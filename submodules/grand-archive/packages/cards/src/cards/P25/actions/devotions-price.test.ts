import { omenScenario } from "../../../testing/omen-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { backdash } from "../../DTR/actions/backdash.ts";
import { inspiringCall } from "../../P26/actions/inspiring-call.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { devotionsPrice } from "./devotions-price.ts";
import { proveAdditionalCardMoveCost } from "../../../testing/additional-card-move-cost.ts";

/** @covers ri955ygd5v-a1 */
describe("devotionsPrice — additional card payment", () => {
  proveAdditionalCardMoveCost(devotionsPrice, 2, false);
});

/** @covers ri955ygd5v-a2 */
for (const n of [0, 1, 2, 3])
  it(`draws for distinct reserve costs then blocks further draws for this turn, costs=${n}`, () => {
    const omens = [blitzMage, sparkAlight, giantTortoise].slice(0, n);
    const { game, p, object, pay } = omenScenario(devotionsPrice, [...omens, ...omens], {
      reserve: 6,
      zones: {
        hand: [devotionsPrice, inspiringCall, ...copies(2, backdash)],
        "main-deck": copies(8),
      },
      opponent: { banishment: [giantTortoise], "main-deck": copies(2) },
    });
    const deck = p.zone("main-deck");
    p.activate(devotionsPrice, {
      reservePayment: pay(2),
      costSelections: [p.cards(backdash).map((c) => c.objectId)],
    });
    passEffectsStack(game);
    expect(p.zone("main-deck")).toEqual(deck.slice(n));
    expect(deck.slice(0, n).every((c) => object(c).zone === "hand")).toBe(true);
    p.activate(inspiringCall, { reservePayment: pay(3) });
    passEffectsStack(game);
    expect(p.zone("main-deck")).toEqual(deck.slice(n));
    advanceToMain(game, p.id, game.state.turn.number);
    expect(object(deck[n]!).zone).toBe("hand");
  });
