import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { proveLinkedStats } from "../../../testing/linked-stats.ts";
import { describe, it, expect } from "vitest";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";
import { stabilizingBladecore } from "./stabilizing-bladecore.ts";
import { proveLinkedRestrictionOwner } from "../../../testing/linked-restriction-owner.ts";

/** @covers CbPHWJ8Upd-a1 */
describe("Stabilizing BladeCore — Link", () => {
  proveIntrinsicLink({
    card: stabilizingBladecore,
    host: trainingSword,
    invalidHost: giantTortoise,
  });
});

/** @covers CbPHWJ8Upd-a2 */
describe("Stabilizing BladeCore Class Bonus", () => {
  for (const classBonus of [false, true])
    proveLinkedStats({
      card: stabilizingBladecore,
      host: "weapon",
      power: classBonus ? 2 : 0,
      classBonus,
    });
});

describe("Linked bonus restriction ownership", () => {
  proveLinkedRestrictionOwner(stabilizingBladecore, "weapon", "power", 0);
});

/** @covers CbPHWJ8Upd-a3 */
it("adds durability to only the linked Sword after the controller's champion levels, without a new target", () => {
  const next = lineageTestChampion("Test Champion", 1);
  const { game, p, q, object, pay } = cardScenario(stabilizingBladecore, {
    reserve: 3,
    zones: {
      field: [trainingSword, trainingSword],
      hand: [stabilizingBladecore],
      "material-deck": [next],
      "main-deck": copies(4),
    },
    opponent: { memory: copies(1), "material-deck": [next], "main-deck": copies(4) },
  });
  const [sword, other] = p.cards(trainingSword);
  p.activate(stabilizingBladecore, {
    targets: { "intrinsic-link-target": [sword!.objectId] },
    reservePayment: pay(3),
  });
  passEffectsStack(game);
  const durability = () => [sword!, other!].map((c) => object(c).counters.durability);
  expect(durability()).toEqual([2, 2]);
  advanceToPhase(game, q.id, "materialize");
  q.materialize(next);
  passEffectsStack(game);
  expect(durability()).toEqual([2, 2]);
  advanceToPhase(game, p.id, "materialize");
  p.materialize(next);
  passEffectsStack(game);
  expect(game.state.decision).toBeNull();
  expect(durability()).toEqual([3, 2]);
});
