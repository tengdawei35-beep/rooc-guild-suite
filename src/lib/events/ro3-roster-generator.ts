import { prisma } from "@/lib/prisma";
import { notifyRosterUpdate } from "@/lib/discord-notifications";
import { localDateKey } from "@/lib/events/attendance-leave-sync";

type GenerateRo3RosterInput = {
  eventId: string;
  guildId: string;
  eventName: string | null;
  eventDate: Date;
  scheduleTimeZone: string | null;
  battlefieldCount: number | null;
  partiesPerBattlefield: number | null;
  mode: "AUTOMATIC" | "PREFERRED";
};

type AvailableRo3Member = {
  id: string;
  characterName: string | null;
  job: string | null;
  guildPercentile: number | null;
  tankScore: number | null;
  tankPercentile: number | null;
  dpsScore: number | null;
  dpsPercentile: number | null;
  pvpScore: number | null;
  pvpPercentile: number | null;
};

type GeneratedParty = {
  battlefield: string;
  partyNumber: number;
  members: AvailableRo3Member[];
};

const PARTY_SIZE = 5;

export async function generateRo3Roster(input: GenerateRo3RosterInput) {
  const battlefieldCount = input.battlefieldCount ?? 0;
  const partiesPerBattlefield = input.partiesPerBattlefield ?? 0;
  if (!Number.isInteger(battlefieldCount) || battlefieldCount < 1 || battlefieldCount > 20) {
    throw new Error("RO3 event must have between 1 and 20 battlefields configured.");
  }
  if (!Number.isInteger(partiesPerBattlefield) || partiesPerBattlefield < 1 || partiesPerBattlefield > 20) {
    throw new Error("RO3 event must have between 1 and 20 parties per battlefield configured.");
  }

  const eventDate = new Date(`${localDateKey(input.eventDate, input.scheduleTimeZone)}T00:00:00.000Z`);
  const [guildMembers, attendanceRows, participationRows] = await Promise.all([
    prisma.guildMember.findMany({
      where: { guildId: input.guildId, active: true, eligible: true },
      select: {
        id: true, characterName: true, job: true,
        guildPercentile: true, tankScore: true, tankPercentile: true,
        dpsScore: true, dpsPercentile: true, pvpScore: true, pvpPercentile: true,
        leaveDates: { where: { date: eventDate }, select: { id: true } },
      },
      orderBy: [{ characterName: "asc" }, { id: "asc" }],
    }),
    prisma.eventAttendance.findMany({
      where: { eventId: input.eventId },
      select: { memberId: true, status: true },
    }),
    prisma.eventParticipation.findMany({
      where: { eventId: input.eventId },
      select: { memberId: true, available: true },
    }),
  ]);

  const attendance = new Map(attendanceRows.map((row) => [row.memberId, row.status]));
  const participation = new Map(participationRows.map((row) => [row.memberId, row.available]));
  const available: AvailableRo3Member[] = guildMembers
    .filter((member) => {
      if (member.leaveDates.length > 0) return false;
      const status = attendance.get(member.id);
      if (status) return status === "AVAILABLE";
      return participation.get(member.id) ?? true;
    })
    .map((member) => ({
      id: member.id,
      characterName: member.characterName,
      job: member.job,
      guildPercentile: member.guildPercentile,
      tankScore: member.tankScore,
      tankPercentile: member.tankPercentile,
      dpsScore: member.dpsScore,
      dpsPercentile: member.dpsPercentile,
      pvpScore: member.pvpScore,
      pvpPercentile: member.pvpPercentile,
    }));

  const parties: GeneratedParty[] = [];
  for (let battlefield = 1; battlefield <= battlefieldCount; battlefield++) {
    for (let partyNumber = 1; partyNumber <= partiesPerBattlefield; partyNumber++) {
      parties.push({ battlefield: `BATTLEFIELD_${battlefield}`, partyNumber, members: [] });
    }
  }

  const remaining = new Map(available.map((member) => [member.id, member]));
  const preferredPartyMemberships = await prisma.guildPreferredPartyMember.findMany({
    where: { party: { guildId: input.guildId }, memberId: { in: available.map((member) => member.id) } },
    orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
    select: { partyId: true, memberId: true },
  });
  const groups = new Map<string, string[]>();
  for (const membership of preferredPartyMemberships) {
    const group = groups.get(membership.partyId) ?? [];
    group.push(membership.memberId);
    groups.set(membership.partyId, group);
  }

  let preferredPartyGroupsPlaced = 0;
  let preferredPartyMembersPlaced = 0;
  for (const memberIds of groups.values()) {
    // A single RO3 party can contain at most five members. Larger preferred
    // groups keep the earliest-joined five together; the remainder are ranked normally.
    const cohort = memberIds.slice(0, PARTY_SIZE)
      .map((memberId) => remaining.get(memberId))
      .filter((member): member is AvailableRo3Member => Boolean(member));
    if (cohort.length < 2) continue;
    const target = parties.find((party) => party.members.length === 0 && cohort.length <= PARTY_SIZE);
    if (!target) continue;
    for (const member of cohort) {
      target.members.push(member);
      remaining.delete(member.id);
      preferredPartyMembersPlaced++;
    }
    preferredPartyGroupsPlaced++;
  }

  let usedPreferredRoster = false;
  if (input.mode === "PREFERRED") {
    const preferredRoster = await prisma.preferredRoster.findUnique({
      where: { guildId_type: { guildId: input.guildId, type: "RO3_CUSTOM" } },
      include: {
        parties: {
          orderBy: [{ battlefield: "asc" }, { partyNumber: "asc" }],
          include: { members: { orderBy: { slotNumber: "asc" } } },
        },
      },
    });

    if (preferredRoster) {
      usedPreferredRoster = true;
      for (const preferredParty of preferredRoster.parties) {
        const target = parties.find((party) =>
          party.battlefield === preferredParty.battlefield &&
          party.partyNumber === preferredParty.partyNumber
        );
        if (!target) continue;
        for (const preferredMember of preferredParty.members) {
          const member = remaining.get(preferredMember.memberId);
          if (!member || target.members.length >= PARTY_SIZE) continue;
          target.members.push(member);
          remaining.delete(member.id);
        }
      }
    }
  }

  // RO3 does not use ROOC scoring formulas. Fill remaining capacity using the
  // already-persisted RO3 PvP score (with deterministic name/id tie-breaks).
  const rankedRemaining = [...remaining.values()].sort((a, b) =>
    (b.pvpScore ?? 0) - (a.pvpScore ?? 0) ||
    (a.characterName ?? "").localeCompare(b.characterName ?? "") ||
    a.id.localeCompare(b.id)
  );
  let cursor = 0;
  for (const party of parties) {
    while (party.members.length < PARTY_SIZE && cursor < rankedRemaining.length) {
      const member = rankedRemaining[cursor++];
      party.members.push(member);
      remaining.delete(member.id);
    }
  }

  const assignedCount = parties.reduce((total, party) => total + party.members.length, 0);
  const rosterName = `${input.mode === "PREFERRED" ? "Preferred - " : ""}${input.eventName || "RO3 Event"} - ${new Intl.DateTimeFormat("en-GB", { timeZone: input.scheduleTimeZone || "Asia/Kuala_Lumpur", day: "numeric", month: "short", year: "numeric" }).format(input.eventDate)}`;

  const roster = await prisma.$transaction(async (tx) => {
    const created = await tx.roster.create({
      data: {
        eventId: input.eventId,
        name: rosterName,
        generationMode: input.mode,
      },
    });

    for (const party of parties) {
      const createdParty = await tx.rosterParty.create({
        data: {
          rosterId: created.id,
          battlefield: party.battlefield as never,
          partyNumber: party.partyNumber,
        },
      });
      for (let index = 0; index < party.members.length; index++) {
        const member = party.members[index];
        await tx.rosterMember.create({
          data: {
            partyId: createdParty.id,
            memberId: member.id,
            slotNumber: index + 1,
            guildPercentile: member.guildPercentile ?? 0,
            tankScore: member.tankScore ?? 0,
            tankPercentile: member.tankPercentile ?? 0,
            dpsScore: member.dpsScore ?? 0,
            dpsPercentile: member.dpsPercentile ?? 0,
            pvpScore: member.pvpScore ?? 0,
            pvpPercentile: member.pvpPercentile ?? 0,
          },
        });
      }
    }
    return created;
  });

  const completeRoster = await prisma.roster.findUnique({
    where: { id: roster.id },
    include: {
      parties: {
        orderBy: [{ battlefield: "asc" }, { partyNumber: "asc" }],
        include: {
          members: {
            orderBy: { slotNumber: "asc" },
            include: { member: { select: { id: true, characterName: true, job: true, priority: true, ro3Stats: true } } },
          },
        },
      },
    },
  });
  if (!completeRoster) throw new Error("RO3 roster was created but could not be loaded.");

  await notifyRosterUpdate({ guildId: input.guildId, eventId: input.eventId, rosterId: roster.id });

  return {
    success: true,
    roster: completeRoster,
    stats: {
      guildMemberCount: guildMembers.length,
      availableMembers: available.length,
      assignedMembers: assignedCount,
      unassignedMembers: Math.max(0, available.length - assignedCount),
      capacity: parties.length * PARTY_SIZE,
      partyCount: parties.length,
      partySize: PARTY_SIZE,
      battlefieldCount,
      usedPreferredRoster,
      usedPreferredParty: preferredPartyMembersPlaced > 0,
      preferredPartyGroupsPlaced,
      preferredPartyMembersPlaced,
    },
  };
}
