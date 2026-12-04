export const TYR_HOUSE_RAKE = 0.09;
export const TYR_RETAINED_POOL = 1 - TYR_HOUSE_RAKE;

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
  return {
    teamAOdds: calculateTyrOdds(teamAPool, teamBPool),
    teamBOdds: calculateTyrOdds(teamBPool, teamAPool),
    teamAPool,
    teamBPool,
    totalPool: teamAPool + teamBPool,
  };
}
