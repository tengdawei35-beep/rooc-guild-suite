import test from "node:test";
import assert from "node:assert/strict";
import { calculateTyrMarket, calculateTyrOdds, TYR_HOUSE_RAKE } from "./odds";

test("9% rake produces 1.91x on an even pool", () => {
  const market = calculateTyrMarket(1000, 1000);
  assert.equal(TYR_HOUSE_RAKE, 0.09);
  assert.equal(market.teamAOdds, 1.91);
  assert.equal(market.teamBOdds, 1.91);
});

test("pool odds preserve a non-negative house margin for either outcome", () => {
  const a = 2000;
  const b = 1000;
  const oddsA = calculateTyrOdds(a, b)!;
  const oddsB = calculateTyrOdds(b, a)!;
  const payoutIfA = a * oddsA;
  const payoutIfB = b * oddsB;
  assert.ok(payoutIfA <= a + b * 0.91);
  assert.ok(payoutIfB <= b + a * 0.91);
});

test("empty selection pools do not receive a finite price", () => {
  assert.equal(calculateTyrOdds(0, 100), null);
  assert.equal(calculateTyrOdds(100, 0), 1);
});
