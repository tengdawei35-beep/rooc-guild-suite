import assert from "node:assert/strict";
import test from "node:test";
import { buildPreferredPartyCohorts, getPreferredPartySuccessor } from "./preferred-party-core";

test("groups only available members and keeps separate parties distinct", () => {
  const cohorts = buildPreferredPartyCohorts([
    { partyId: "alpha", memberId: "a1" },
    { partyId: "beta", memberId: "b1" },
    { partyId: "alpha", memberId: "a2" },
    { partyId: "alpha", memberId: "a3" },
    { partyId: "beta", memberId: "b2" },
    { partyId: "solo", memberId: "s1" },
  ], ["a1", "a2", "b1", "b2", "s1"], 5);

  assert.deepEqual(cohorts, [["a1", "a2"], ["b1", "b2"]]);
});

test("caps a large Preferred Party to one game party while preserving join order", () => {
  const memberships = Array.from({ length: 7 }, (_, index) => ({
    partyId: "large",
    memberId: `m${index + 1}`,
  }));

  assert.deepEqual(
    buildPreferredPartyCohorts(memberships, memberships.map((member) => member.memberId), 5),
    [["m1", "m2", "m3", "m4", "m5"]],
  );
});

test("transfers creator ownership to the earliest remaining member", () => {
  assert.equal(
    getPreferredPartySuccessor(
      [{ memberId: "creator" }, { memberId: "oldest" }, { memberId: "newer" }],
      "creator",
    ),
    "oldest",
  );
  assert.equal(getPreferredPartySuccessor([{ memberId: "creator" }], "creator"), null);
});
