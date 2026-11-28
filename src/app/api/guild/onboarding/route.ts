import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getCurrentAuth, hasPermission } from "@/lib/auth";
import { hasGuildModule, RESOURCE_SUITE_MODULE } from "@/lib/auth/modules";
import { prisma } from "@/lib/prisma";
import { getNotificationConfig } from "@/lib/discord-notifications";

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(auth.originalRole, "guild.manage")) {
    return NextResponse.json({ error: "You do not have permission to view guild onboarding." }, { status: 403 });
  }

  const guildId = auth.guild.id;
  const canManageUsers = hasPermission(auth.originalRole, "users.manage");
  const canManageEvents = hasPermission(auth.originalRole, "events.manage");
  const canManageApplicants = hasPermission(auth.originalRole, "applicants.manage");
  const canViewResources = hasPermission(auth.originalRole, "allocation.view");
  const [guild, members, managers, events, resourceSuite, activeInvites, config, callRows, eventChannelRows, progress] = await Promise.all([
    prisma.guild.findUnique({ where: { id: guildId }, select: { gameType: true } }),
    prisma.guildMember.count({ where: { guildId, active: true } }),
    canManageUsers ? prisma.guildMembership.count({ where: { guildId, role: { in: ["ADMIN", "MANAGER", "OFFICER"] } } }) : Promise.resolve(0),
    canManageEvents ? prisma.event.count({ where: { guildId } }) : Promise.resolve(0),
    canViewResources ? hasGuildModule(guildId, RESOURCE_SUITE_MODULE) : Promise.resolve(false),
    canManageApplicants ? prisma.applicantInvite.count({ where: { guildId, active: true } }) : Promise.resolve(0),
    getNotificationConfig(guildId),
    prisma.$queryRaw<Array<{ webhook_url: string | null }>>`SELECT "webhook_url" FROM "guild_call_webhooks" WHERE "guild_id" = ${guildId} LIMIT 1`.catch(() => []),
    prisma.$queryRaw<Array<{ channel_id: string | null }>>`SELECT "channel_id" FROM "guild_event_discord_channels" WHERE "guild_id" = ${guildId} LIMIT 1`.catch(() => []),
    prisma.guildOnboardingProgress.findUnique({ where: { guildId }, select: { dismissedAt: true } }),
  ]);

  const tasks = [
    {
      id: "members",
      title: "Import or add your guild members",
      description: "Build your member directory. You can import a roster or add characters individually, then review profiles and jobs.",
      href: "/guild/members",
      complete: members > 0,
      count: members,
    },
    ...(canManageUsers ? [{
      id: "team",
      title: "Add your management team",
      description: "Give trusted managers and officers access from Users. Add their Discord accounts and assign the appropriate guild role.",
      href: "/guild/users",
      complete: managers > 1,
      count: managers,
    }] : []),
    {
      id: "notifications",
      title: "Configure Discord notifications",
      description: "Choose the Discord channels or webhooks HMDL should use. After saving, send a test message from Discord Notifications to verify delivery.",
      href: "/guild/notifications",
      complete: Boolean(config?.rosterWebhookUrl || config?.bidWebhookUrl || config?.statsWebhookUrl || callRows[0]?.webhook_url || eventChannelRows[0]?.channel_id),
    },
    ...(canManageEvents ? [{
      id: "event",
      title: "Create your first event",
      description: "Schedule an event to start managing attendance, rosters and event communications.",
      href: "/events",
      complete: events > 0,
      count: events,
    }] : []),
    ...(resourceSuite ? [{
      id: "resources",
      title: "Configure guild resources",
      description: guild?.gameType === "RO3"
        ? "Set up a season, reward pools and event reward configuration for your RO3 guild."
        : "Add the resources your guild distributes, then configure limits and reservations.",
      href: "/guild/resources",
      complete: guild?.gameType === "RO3"
        ? await prisma.ro3Season.count({ where: { guildId } }).then(count => count > 0)
        : await prisma.resource.count({ where: { guildId, active: true } }).then(count => count > 0),
    }] : []),
    ...(canManageApplicants ? [{
      id: "recruitment",
      title: "Set up your recruitment application link",
      description: "Generate a reusable application link, share it with prospective members, and revoke it if it is no longer needed.",
      href: "/guild/applicants",
      complete: activeInvites > 0,
      count: activeInvites,
    }] : []),
  ];

  return NextResponse.json({
    tasks,
    completed: tasks.filter(task => task.complete).length,
    total: tasks.length,
    dismissed: Boolean(progress?.dismissedAt),
    readOnly: !auth.subscriptionActive,
  });
}

export async function PATCH(request: Request) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!auth.subscriptionActive || !hasPermission(auth.role, "guild.manage")) {
    return NextResponse.json({ error: "You do not have permission to manage guild onboarding." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({})) as { dismissed?: unknown };
  if (typeof body.dismissed !== "boolean") {
    return NextResponse.json({ error: "A valid dismissal state is required." }, { status: 400 });
  }

  await prisma.guildOnboardingProgress.upsert({
    where: { guildId: auth.guild.id },
    create: { id: randomUUID(), guildId: auth.guild.id, dismissedAt: body.dismissed ? new Date() : null },
    update: { dismissedAt: body.dismissed ? new Date() : null },
  });
  return NextResponse.json({ success: true, dismissed: body.dismissed });
}
