export const TYR_HOUSE_RAKE = 0.09;
export const TYR_RETAINED_POOL = 1 - TYR_HOUSE_RAKE;

// A balanced, no-wager market opens at 1.91x on each side (9% rake).
// This is a display-only starting quote: it does not create virtual wagers,
// alter the recorded pool, or participate in closing odds and settlement.
export const TYR_INITIAL_BALANCED_ODDS = 1 + TYR_RETAINED_POOL;

export function calculateTyrOdds(teamPool: number, opposingPool: number) {
  if (teamPool <= 0) return null;
  const raw = 1 + TYR_RETAINED_POOL * opposingPool / teamPool;
  // Always round down: rounding to nearest could create a tiny overpayment at settlement.
  return Math.floor((raw + Number.EPSILON) * 1_000_000) / 1_000_000;
}

export function floorCurrencyAmount(value: number) {
  return Math.floor((value + Number.EPSILON) * 100) / 100;
}

export function calculateTyrMarket(teamAPool: number, teamBPool: number) {
  const hasNoWagers = teamAPool <= 0 && teamBPool <= 0;
  return {
    teamAOdds: hasNoWagers ? TYR_INITIAL_BALANCED_ODDS : calculateTyrOdds(teamAPool, teamBPool),
    teamBOdds: hasNoWagers ? TYR_INITIAL_BALANCED_ODDS : calculateTyrOdds(teamBPool, teamAPool),
    teamAPool,
    teamBPool,
    totalPool: teamAPool + teamBPool,
  };
}
