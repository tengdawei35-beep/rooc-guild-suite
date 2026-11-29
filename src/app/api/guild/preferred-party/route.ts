import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAuth } from "@/lib/auth";
import { getPreferredPartySuccessor } from "@/lib/events/preferred-party-core";

async function getOwnGuildMember(auth: NonNullable<Awaited<ReturnType<typeof getCurrentAuth>>>) {
  return prisma.guildMember.findFirst({
    where: { guildId: auth.guild.id, active: true, OR: [{ userId: auth.user.id }, { discordUserId: auth.user.discordId }] },
    select: { id: true, guildId: true, characterName: true },
  });
}

function conflict(message: string) {
  return NextResponse.json({ error: message }, { status: 409 });
}

export async function GET() {
  try {
    const auth = await getCurrentAuth();
    if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    // Management roles can inspect every Preferred Party in their current guild.
    // This is read-only and remains available when a subscription has expired.
    if (auth.role !== "MEMBER" && !auth.role.endsWith("_MEMBER")) {
      const parties = await prisma.guildPreferredParty.findMany({
        where: { guildId: auth.guild.id },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: {
          createdBy: { select: { id: true, characterName: true, job: true } },
          members: {
            orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
            include: { member: { select: { id: true, characterName: true, job: true } } },
          },
        },
      });
      return NextResponse.json({
        managementView: true,
        parties: parties.map((party) => ({
          id: party.id,
          createdByMemberId: party.createdByMemberId,
          creatorName: party.createdBy.characterName,
          members: party.members.map((entry) => ({
            memberId: entry.member.id,
            characterName: entry.member.characterName,
            job: entry.member.job,
            joinedAt: entry.joinedAt,
          })),
        })),
      });
    }

    const ownMember = await getOwnGuildMember(auth);
    if (!ownMember) return NextResponse.json({ error: "Your active guild member profile could not be found. Ask guild management to link your Discord account." }, { status: 404 });

    const [membership, candidates] = await Promise.all([
      prisma.guildPreferredPartyMember.findUnique({
        where: { memberId: ownMember.id },
        include: { party: { include: {
          createdBy: { select: { id: true, characterName: true } },
          members: { orderBy: [{ joinedAt: "asc" }, { id: "asc" }], include: { member: { select: { id: true, characterName: true, job: true } } } },
        } } },
      }),
      prisma.guildMember.findMany({
        where: { guildId: auth.guild.id, active: true, preferredPartyMembership: { is: null } },
        orderBy: [{ characterName: "asc" }, { id: "asc" }],
        select: { id: true, characterName: true, job: true },
      }),
    ]);

    const party = membership?.party ?? null;
    return NextResponse.json({
      managementView: false,
      ownMemberId: ownMember.id,
      party: party ? {
        id: party.id,
        createdByMemberId: party.createdByMemberId,
        isCreator: party.createdByMemberId === ownMember.id,
        members: party.members.map((entry) => ({
          memberId: entry.member.id, characterName: entry.member.characterName, job: entry.member.job, joinedAt: entry.joinedAt,
        })),
      } : null,
      candidates: candidates.filter((member) => member.id !== ownMember.id),
    });
  } catch (error) {
    console.error("[PREFERRED PARTY] GET failed:", error);
    return NextResponse.json({ error: "Failed to load Preferred Party." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getCurrentAuth();
    if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    if (!auth.subscriptionActive) return NextResponse.json({ error: "SUBSCRIPTION_INACTIVE" }, { status: 403 });
    const ownMember = await getOwnGuildMember(auth);
    if (!ownMember) return NextResponse.json({ error: "Your active guild member profile could not be found. Ask guild management to link your Discord account." }, { status: 404 });
    const body = await request.json().catch(() => ({}));
    const action = body?.action;

    if (action === "create") {
      const party = await prisma.$transaction(async (tx) => {
        const existing = await tx.guildPreferredPartyMember.findUnique({ where: { memberId: ownMember.id } });
        if (existing) throw new Error("ALREADY_IN_PARTY");
        return tx.guildPreferredParty.create({ data: { guildId: auth.guild.id, createdByMemberId: ownMember.id, members: { create: { memberId: ownMember.id } } }, include: { members: true } });
      }, { isolationLevel: "Serializable" });
      return NextResponse.json({ party }, { status: 201 });
    }

    if (action === "add") {
      const memberId = typeof body.memberId === "string" ? body.memberId : "";
      if (!memberId) return NextResponse.json({ error: "Member ID is required." }, { status: 400 });
      await prisma.$transaction(async (tx) => {
        const party = await tx.guildPreferredParty.findFirst({ where: { guildId: auth.guild.id, createdByMemberId: ownMember.id }, select: { id: true } });
        if (!party) throw new Error("NOT_PARTY_CREATOR");
        const target = await tx.guildMember.findFirst({ where: { id: memberId, guildId: auth.guild.id, active: true }, select: { id: true } });
        if (!target) throw new Error("MEMBER_NOT_FOUND");
        const existing = await tx.guildPreferredPartyMember.findUnique({ where: { memberId } });
        if (existing) throw new Error("TARGET_ALREADY_IN_PARTY");
        await tx.guildPreferredPartyMember.create({ data: { partyId: party.id, memberId } });
      }, { isolationLevel: "Serializable" });
      return NextResponse.json({ success: true });
    }

    if (action === "remove") {
      const memberId = typeof body.memberId === "string" ? body.memberId : "";
      if (!memberId) return NextResponse.json({ error: "Member ID is required." }, { status: 400 });
      await prisma.$transaction(async (tx) => {
        const party = await tx.guildPreferredParty.findFirst({ where: { guildId: auth.guild.id, createdByMemberId: ownMember.id }, select: { id: true } });
        if (!party) throw new Error("NOT_PARTY_CREATOR");
        if (memberId === ownMember.id) throw new Error("USE_LEAVE_ACTION");
        const target = await tx.guildPreferredPartyMember.findFirst({ where: { partyId: party.id, memberId }, select: { id: true } });
        if (!target) throw new Error("MEMBER_NOT_IN_PARTY");
        await tx.guildPreferredPartyMember.delete({ where: { id: target.id } });
      }, { isolationLevel: "Serializable" });
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "ALREADY_IN_PARTY" || message === "TARGET_ALREADY_IN_PARTY") return conflict("A player can only belong to one Preferred Party.");
    if (message === "NOT_PARTY_CREATOR") return NextResponse.json({ error: "Only the Preferred Party creator can manage its members." }, { status: 403 });
    if (message === "MEMBER_NOT_FOUND") return NextResponse.json({ error: "Active guild member not found." }, { status: 404 });
    if (message === "MEMBER_NOT_IN_PARTY") return NextResponse.json({ error: "That player is not in your Preferred Party." }, { status: 404 });
    if (message === "USE_LEAVE_ACTION") return NextResponse.json({ error: "Use the leave action to leave your own Preferred Party." }, { status: 400 });
    if (typeof error === "object" && error !== null && "code" in error && (error.code === "P2002" || error.code === "P2034")) return conflict("A player can only belong to one Preferred Party.");
    console.error("[PREFERRED PARTY] POST failed:", error);
    return NextResponse.json({ error: "Failed to update Preferred Party." }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const auth = await getCurrentAuth();
    if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    const ownMember = await getOwnGuildMember(auth);
    if (!ownMember) return NextResponse.json({ error: "Your active guild member profile could not be found." }, { status: 404 });
    await prisma.$transaction(async (tx) => {
      const membership = await tx.guildPreferredPartyMember.findUnique({
        where: { memberId: ownMember.id },
        include: { party: { include: { members: { orderBy: [{ joinedAt: "asc" }, { id: "asc" }], select: { id: true, memberId: true } } } } },
      });
      if (!membership || membership.party.guildId !== auth.guild.id) throw new Error("NOT_IN_PARTY");
      if (membership.party.createdByMemberId === ownMember.id) {
        const successorMemberId = getPreferredPartySuccessor(membership.party.members, ownMember.id);
        if (successorMemberId) {
          await tx.guildPreferredParty.update({ where: { id: membership.partyId }, data: { createdByMemberId: successorMemberId } });
          await tx.guildPreferredPartyMember.delete({ where: { id: membership.id } });
        } else await tx.guildPreferredParty.delete({ where: { id: membership.partyId } });
      } else await tx.guildPreferredPartyMember.delete({ where: { id: membership.id } });
    }, { isolationLevel: "Serializable" });
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "NOT_IN_PARTY") return NextResponse.json({ error: "You are not in a Preferred Party." }, { status: 404 });
    console.error("[PREFERRED PARTY] DELETE failed:", error);
    return NextResponse.json({ error: "Failed to leave Preferred Party." }, { status: 500 });
  }
}
