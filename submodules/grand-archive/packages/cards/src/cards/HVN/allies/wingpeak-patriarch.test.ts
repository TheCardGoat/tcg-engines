import { describe, expect, it } from "vitest";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { proveOtherSubtypePower } from "../../../testing/other-subtype-power.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainedHawk } from "../../DOA/allies/trained-hawk.ts";
import { flickeringCinder } from "../../DTR/actions/flickering-cinder.ts";
import { trainedBirdroid } from "../../PRD/allies/trained-birdroid.ts";
import { wingpeakPatriarch } from "./wingpeak-patriarch.ts";

/** @covers wov58exji1-a1 */
it("adds power to other friendly Birds, including an Automaton, only while the Patriarch stays on the field", () => {
  const { p, q, game, stat, pay } = cardScenario(wingpeakPatriarch, {
    reserve: 1,
    zones: {
      field: [wingpeakPatriarch, trainedBirdroid, trainedHawk, giantTortoise],
      hand: [flickeringCinder],
    },
    opponent: { field: [trainedHawk] },
  });
  const source = p.card(wingpeakPatriarch),
    refs = [
      p.card(trainedBirdroid),
      p.card(trainedHawk),
      p.card(giantTortoise),
      q.card(trainedHawk),
    ];
  expect(stat(source, "power")).toBe(1);
  expect(refs.map((c) => stat(c, "power"))).toEqual([3, 3, 1, 2]);
  p.activate(flickeringCinder, {
    reservePayment: pay(1),
    targets: { "target-1": [source.objectId] },
  });
  passEffectsStack(game);
  expect(refs.map((c) => stat(c, "power"))).toEqual([2, 2, 1, 2]);
});

describe("Wingpeak Patriarch boosts other Birds", () =>
  proveOtherSubtypePower(wingpeakPatriarch, trainedHawk, false));
