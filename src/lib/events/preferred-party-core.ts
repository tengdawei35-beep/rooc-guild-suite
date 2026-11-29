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
