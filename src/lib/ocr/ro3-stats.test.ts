import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRO3StatLines } from "./ro3-stats.ts";

test("parses flat physical and magic penetration values without percent signs", () => {
  const stats = parseRO3StatLines([
    "Physical Penetration 250",
    "Magic Penetration 139",
  ].join("\n"));

  assert.equal(stats.physicalPenetrationPercent, "250");
  assert.equal(stats.magicPenetrationPercent, "139");
});

test("parses comma-separated target modifiers and percentage modifiers", () => {
  const stats = parseRO3StatLines([
    "DMG vs All Job 1,025",
    "DMG Reduction vs All Job 875",
    "DMG vs Medium Enemies 3.12%",
    "Magic Damage Bonus 3.30%",
    "Damage Increase 4.50%",
  ].join("\n"));

  assert.equal(stats.damageVsAllJob, "1025");
  assert.equal(stats.damageReductionVsAllJob, "875");
  assert.equal(stats.damageVsMedium, "3.12");
  assert.equal(stats.magicDamageBonusPercent, "3.30");
  assert.equal(stats.damageIncreasePercent, "4.50");
});

test("parses multiple stat pairs returned on one OCR line", () => {
  const stats = parseRO3StatLines(
    "PATK 3753 MATK 5031 PDEF 1726 MDEF 1633",
  );

  assert.equal(stats.patk, "3753");
  assert.equal(stats.matk, "5031");
  assert.equal(stats.pdef, "1726");
  assert.equal(stats.mdef, "1633");
});

test("does not match stat aliases embedded inside unrelated words", () => {
  const stats = parseRO3StatLines("CHAMPION HPOT 999");
  assert.equal(stats.hp, undefined);
});
