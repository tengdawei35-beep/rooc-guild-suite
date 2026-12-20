import { NextResponse } from "next/server";
import { getCurrentPlatformUser } from "@/lib/auth/platform";
import { prisma } from "@/lib/prisma";
import { isGameType } from "@/lib/games";

function isUniqueConstraintError(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentPlatformUser();
    if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

    const body = await request.json() as {
      planId?: string;
      guildId?: string;
      guildName?: string;
      discordGuildId?: string;
      gameType?: unknown;
    };

    const planId = body.planId?.trim();
    const guildId = body.guildId?.trim();
    const guildName = body.guildName?.trim();
    const discordGuildId = body.discordGuildId?.trim();

    if (!planId) return NextResponse.json({ error: "PLAN_REQUIRED" }, { status: 400 });
    if (!guildId) {
      if (!guildName || !discordGuildId || !isGameType(body.gameType)) {
        return NextResponse.json({ error: "PLAN_GUILD_DETAILS_AND_GAME_REQUIRED" }, { status: 400 });
      }
      if (guildName.length < 2 || guildName.length > 100) {
        return NextResponse.json({ error: "INVALID_GUILD_NAME" }, { status: 400 });
      }
      if (!/^\d{17,20}$/.test(discordGuildId)) {
        return NextResponse.json({ error: "INVALID_DISCORD_GUILD_ID" }, { status: 400 });
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      // Serialize all Casual activations for this account so concurrent requests
      // cannot provision a second free guild after both pass the eligibility check.
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(87242, hashtext(${user.id}))`;

      const plan = await tx.plan.findFirst({
        where: { id: planId, active: true, name: { equals: "Casual", mode: "insensitive" } },
        include: { modules: true },
      });
      if (!plan) return { error: "INVALID_CASUAL_PLAN", status: 400 } as const;
      if (!plan.modules.some((item) => item.module === "CORE")) {
        return { error: "CASUAL_PLAN_CONFIGURATION_INVALID", status: 500 } as const;
      }

      const now = new Date();
      const existingCasualGuild = await tx.guild.findFirst({
        where: {
          ownerUserId: user.id,
          ...(guildId ? { id: { not: guildId } } : {}),
          subscriptions: {
            some: {
              plan: { name: { equals: "Casual", mode: "insensitive" } },
              status: { in: ["ACTIVE", "TRIALING"] },
              OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
            },
          },
        },
        select: { id: true, name: true },
      });
      if (existingCasualGuild) {
        return { error: "CASUAL_GUILD_LIMIT_REACHED", status: 409 } as const;
      }

      let targetGuildId: string;
      if (guildId) {
        const guild = await tx.guild.findUnique({
          where: { id: guildId },
          include: {
            subscriptions: {
              where: {
                status: { in: ["ACTIVE", "TRIALING"] },
                OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
              },
              include: { plan: true },
            },
          },
        });
        if (!guild || guild.ownerUserId !== user.id) {
          return { error: "GUILD_NOT_OWNED", status: 403 } as const;
        }
        const activeSubscription = guild.subscriptions[0];
        if (activeSubscription) {
          if (activeSubscription.plan.name.toLowerCase() === "casual") {
            return { guildId: guild.id, alreadyActive: true } as const;
          }
          return { error: "GUILD_ALREADY_SUBSCRIBED", status: 409 } as const;
        }
        targetGuildId = guild.id;
      } else {
        if (await tx.guild.findUnique({ where: { discordGuildId }, select: { id: true } })) {
          return { error: "DISCORD_GUILD_ALREADY_REGISTERED", status: 409 } as const;
        }
        const guild = await tx.guild.create({
          data: {
            name: guildName!,
            discordGuildId: discordGuildId!,
            gameType: body.gameType as "ROOC" | "RO3",
            ownerUserId: user.id,
          },
        });
        await tx.guildMembership.create({
          data: { guildId: guild.id, userId: user.id, role: "ADMIN" },
        });
        targetGuildId = guild.id;
      }

      await tx.guildSubscription.create({
        data: {
          guildId: targetGuildId,
          planId: plan.id,
          status: "ACTIVE",
          provider: "hmdl-free",
          currentPeriodStart: now,
          currentPeriodEnd: null,
        },
      });

      await tx.guildModuleEntitlement.deleteMany({ where: { guildId: targetGuildId } });
      await tx.guildModuleEntitlement.createMany({
        data: plan.modules.map((module) => ({
          guildId: targetGuildId,
          module: module.module,
          enabled: true,
        })),
      });

      return { guildId: targetGuildId, alreadyActive: false } as const;
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ success: true, guildId: result.guildId, alreadyActive: result.alreadyActive });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json({ error: "DISCORD_GUILD_ALREADY_REGISTERED" }, { status: 409 });
    }
    console.error("[BILLING CASUAL]", error);
    return NextResponse.json({ error: "CASUAL_ACTIVATION_FAILED" }, { status: 500 });
  }
}
