export type PreferredPartyMembershipRow = {
  partyId: string;
  memberId: string;
};

/**
 * Returns one cohort per party, preserving the supplied membership order
 * (callers should supply joinedAt/id order). Only available members are kept.
 * A cohort is capped at one in-game party; overflow follows normal ranking.
 */
export function buildPreferredPartyCohorts(
  memberships: PreferredPartyMembershipRow[],
  availableMemberIds: string[],
  partySize = 5,
): string[][] {
  const available = new Set(availableMemberIds);
  const groups = new Map<string, string[]>();

  for (const membership of memberships) {
    if (!available.has(membership.memberId)) continue;
    const group = groups.get(membership.partyId) ?? [];
    if (!group.includes(membership.memberId)) group.push(membership.memberId);
    groups.set(membership.partyId, group);
  }

  return [...groups.values()]
    .filter((members) => members.length >= 2)
    .map((members) => members.slice(0, partySize));
}

/** Members must already be ordered by joinedAt ascending, then stable id. */
export function getPreferredPartySuccessor(
  members: Array<{ memberId: string }>,
  leavingMemberId: string,
): string | null {
  return members.find((member) => member.memberId !== leavingMemberId)?.memberId ?? null;
}


export type Ro3RoleMember = {
  id: string;
  job: string | null;
  pvpScore: number | null;
};

export type Ro3PartyRole = "TANK" | "ARCHBISHOP" | "DPS";

export function getRo3PartyRole(job: string | null): Ro3PartyRole {
  const normalized = (job ?? "").trim().toLowerCase();
  if (normalized === "archbishop") return "ARCHBISHOP";
  if (/\\(tank\\)$/.test(normalized)) return "TANK";
  return "DPS";
}

/**
 * Selects the highest-scoring available member for the most underfilled
 * composition role. Preferred Party/template members already in the party
 * are counted first and are never moved.
 */
export function selectRo3RoleBalancedMember<T extends Ro3RoleMember>(
  partyMembers: T[],
  candidates: T[],
): T | undefined {
  const counts = {
    TANK: partyMembers.filter((member) => getRo3PartyRole(member.job) === "TANK").length,
    ARCHBISHOP: partyMembers.filter((member) => getRo3PartyRole(member.job) === "ARCHBISHOP").length,
    DPS: partyMembers.filter((member) => getRo3PartyRole(member.job) === "DPS").length,
  };
  const targets: Array<[Ro3PartyRole, number]> = [
    ["TANK", 1],
    ["ARCHBISHOP", 1],
    ["DPS", 3],
  ];
  const desiredRole = targets.find(([role, target]) => counts[role] < target)?.[0];
  const ranked = [...candidates].sort((a, b) =>
    (b.pvpScore ?? 0) - (a.pvpScore ?? 0) ||
    a.id.localeCompare(b.id)
  );
  return ranked.find((member) => getRo3PartyRole(member.job) === desiredRole) ?? ranked[0];
}
