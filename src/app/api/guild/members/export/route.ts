import { NextResponse } from "next/server";

import { getCurrentAuth } from "@/lib/auth";
import { getCurrentPlatformUser } from "@/lib/auth/platform";
import { prisma } from "@/lib/prisma";
import { RO3_STAT_FIELDS } from "@/lib/constants/ro3-stats";

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = typeof value === "string" ? value : typeof value === "object" ? JSON.stringify(value) : String(value);
  // Prevent spreadsheet formula execution when opening exported data.
  if (typeof value === "string" && ["=", "+", "@", "-", "\t", "\r"].includes(text[0])) text = "'" + text;
  return `"${text.replace(/"/g, '""')}"`;
}

function iso(value: Date | null | undefined): string {
  return value ? value.toISOString() : "";
}

export async function GET() {
  try {
    const auth = await getCurrentAuth();
    if (!auth) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    // Guild Admins/Managers and authenticated platform admins may export this guild roster.
    // A platform session must belong to the same user as the active guild session.
    const platformUser = await getCurrentPlatformUser();
    const isPlatformAdmin = platformUser?.id === auth.user.id;
    if (!isPlatformAdmin && auth.originalRole !== "ADMIN" && auth.originalRole !== "MANAGER") {
      return NextResponse.json({ error: "Only guild Admins, Managers, and platform admins can export roster data." }, { status: 403 });
    }

    const guild = await prisma.guild.findUnique({
      where: { id: auth.guild.id },
      select: { name: true, gameType: true },
    });
    if (!guild) return NextResponse.json({ error: "Guild not found." }, { status: 404 });

    const members = await prisma.guildMember.findMany({
      where: { guildId: auth.guild.id },
      orderBy: [{ characterName: "asc" }, { id: "asc" }],
      include: {
        leaveDates: { orderBy: { date: "asc" } },
        preferredPartyMembership: {
          include: {
            party: {
              include: {
                createdBy: { select: { characterName: true } },
              },
            },
          },
        },
        participations: {
          include: { event: { select: { date: true, type: true, eventTypeName: true } } },
          orderBy: { createdAt: "asc" },
        },
        eventAttendance: {
          include: { event: { select: { date: true, type: true, eventTypeName: true } } },
          orderBy: { respondedAt: "asc" },
        },
      },
    });

    const baseColumns: Array<[string, (member: (typeof members)[number]) => unknown]> = [
      ["Guild", () => guild.name],
      ["Game Type", () => guild.gameType],
      ["Member ID", m => m.id],
      ["User ID", m => m.userId],
      ["Discord User ID", m => m.discordUserId],
      ["Discord Username", m => m.discordUsername],
      ["Character Name", m => m.characterName],
      ["Job", m => m.job],
      ["Priority", m => m.priority],
      ["Active", m => m.active],
      ["Eligible", m => m.eligible],
      ["Remarks", m => m.remarks],
      ["Created At", m => iso(m.createdAt)],
      ["Updated At", m => iso(m.updatedAt)],
      ["HP", m => m.hp],
      ["PATK", m => m.patk],
      ["MATK", m => m.matk],
      ["PDEF", m => m.pdef],
      ["MDEF", m => m.mdef],
      ["PvP Damage Bonus", m => m.pvpDamageBonus],
      ["PvP Damage Reduction", m => m.pvpDamageReduction],
      ["Physical Damage %", m => m.pdmgPercent],
      ["Magic Damage %", m => m.mdmgPercent],
      ["Physical Damage Reduction %", m => m.pdmgReductionPercent],
      ["Magic Damage Reduction %", m => m.mdmgReductionPercent],
      ["Crit Resistance", m => m.critRes],
      ["Ignore PDEF", m => m.ignorePdef],
      ["Ignore MDEF", m => m.ignoreMdef],
      ["Damage vs Small", m => m.damageVsSmall],
      ["Damage Reduction vs Small", m => m.damageReductionVsSmall],
      ["Damage vs Medium", m => m.damageVsMedium],
      ["Damage Reduction vs Medium", m => m.damageReductionVsMedium],
      ["Damage vs Demi-Human", m => m.damageVsDemiHuman],
      ["Damage Reduction vs Demi-Human", m => m.damageReductionVsDemiHuman],
      ["Damage vs Brute", m => m.damageVsBrute],
      ["Damage Reduction vs Brute", m => m.damageReductionVsBrute],
      ["Equipment PDEF %", m => m.equipmentPdefPercent],
      ["Equipment MDEF %", m => m.equipmentMdefPercent],
      ["Guild Percentile", m => m.guildPercentile],
      ["Tank Score", m => m.tankScore],
      ["Tank Percentile", m => m.tankPercentile],
      ["DPS Score", m => m.dpsScore],
      ["DPS Percentile", m => m.dpsPercentile],
      ["PvP Score", m => m.pvpScore],
      ["PvP Percentile", m => m.pvpPercentile],
      ["Guild Rank", m => m.guildRank],
      ["Tank Rank", m => m.tankRank],
      ["DPS Rank", m => m.dpsRank],
      ["PvP Rank", m => m.pvpRank],
      ["Preferred Party ID", m => m.preferredPartyMembership?.partyId],
      ["Preferred Party Creator", m => m.preferredPartyMembership?.party.createdBy.characterName],
      ["Preferred Party Joined At", m => iso(m.preferredPartyMembership?.joinedAt)],
      ["Unavailable Dates", m => m.leaveDates.map(d => ({ date: iso(d.date), reason: d.reason }))],
      ["Event Participation History", m => m.participations.map(p => ({ date: iso(p.event.date), type: p.event.type, eventName: p.event.eventTypeName, available: p.available, remarks: p.remarks }))],
      ["Event Attendance History", m => m.eventAttendance.map(a => ({ date: iso(a.event.date), type: a.event.type, eventName: a.event.eventTypeName, status: a.status, respondedAt: iso(a.respondedAt) }))],
    ];

    const ro3Columns = RO3_STAT_FIELDS.map(({ key, label }) => [`RO3 ${label}`, (m: (typeof members)[number]) => {
      const stats = m.ro3Stats && typeof m.ro3Stats === "object" && !Array.isArray(m.ro3Stats)
        ? m.ro3Stats as Record<string, unknown>
        : {};
      return stats[key];
    }] as [string, (member: (typeof members)[number]) => unknown]);

    const columns = [...baseColumns, ...ro3Columns];
    const lines = [
      columns.map(([label]) => csvCell(label)).join(","),
      ...members.map(member => columns.map(([, getValue]) => csvCell(getValue(member))).join(",")),
    ];
    const csv = "\uFEFF" + lines.join("\r\n");
    const safeGuildName = guild.name.replace(/[^a-z0-9-_]+/gi, "_").replace(/^_+|_+$/g, "") || "guild";
    const filename = `${safeGuildName}_roster_${new Date().toISOString().slice(0, 10)}.csv`;

    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store, private",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[MEMBERS EXPORT] Failed to export guild roster:", error);
    return NextResponse.json({ error: "Failed to export roster data." }, { status: 500 });
  }
}
