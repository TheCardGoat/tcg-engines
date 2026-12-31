import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { reduceToAsh } from "../../P24/actions/reduce-to-ash.ts";
import { protoKeyCrest } from "../../P25/items/proto-key-crest.ts";
import { describe, it, expect } from "vitest";
import { protoArchiveScout } from "./proto-archive-scout.ts";
import { proveStateStealth } from "../../../testing/state-stealth.ts";

/** @covers kYJUmd11o1-a1 */
describe("proto-archive-scout — conditional Stealth", () => {
  proveStateStealth(protoArchiveScout, "awake");
});

/** @covers kYJUmd11o1-a2 */
for (const own of [true, false])
  it(`checks the exact named object only on the controller's field, own=${own}`, () => {
    const { game, p, stat, pay } = cardScenario(protoArchiveScout, {
      reserve: 3,
      zones: {
        field: [protoArchiveScout, ...(own ? [protoKeyCrest] : [])],
        graveyard: [protoKeyCrest],
        hand: [reduceToAsh],
      },
      opponent: { field: [protoKeyCrest] },
    });
    const scout = p.card(protoArchiveScout);
    expect(stat(scout, "power")).toBe(own ? 3 : 2);
    if (own) {
      p.activate(reduceToAsh, {
        reservePayment: pay(3),
        targets: { "target-1": [p.card(protoKeyCrest, { zone: "field" }).objectId] },
      });
      passEffectsStack(game);
      expect(stat(scout, "power")).toBe(2);
    }
  });
