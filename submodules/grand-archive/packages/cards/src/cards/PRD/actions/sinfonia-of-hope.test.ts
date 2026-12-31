import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { livelyChorale } from "../../HVN/actions/lively-chorale.ts";
import { attuneWithTheWinds } from "../../DOA/actions/attune-with-the-winds.ts";
import { describe, it, expect } from "vitest";
import { sinfoniaOfHope } from "./sinfonia-of-hope.ts";
import { proveTargetedAllyStat } from "../../../testing/targeted-ally-stat.ts";

/** @covers 7QmyDecqkk-a1 */

describe("sinfoniaOfHope — temporary ally bonus", () => {
  proveTargetedAllyStat({
    card: sinfoniaOfHope,
    property: "life",
    bonus: 2,
    targets: "one",
    human: false,
    extraCost: 0,
  });
});

/** @covers 7QmyDecqkk-a2 */
for (const matching of [true, false])
  for (const expire of [false, true])
    it(`discounts only the next Harmony and ignores non-Harmony cards, class=${matching}, expired=${expire}`, () => {
      const { game, p, object, stat, pay, activateFor } = cardScenario(sinfoniaOfHope, {
        matching,
        reserve: 11,
        zones: {
          hand: [sinfoniaOfHope, attuneWithTheWinds, attuneWithTheWinds, livelyChorale],
          field: [giantTortoise],
          "main-deck": copies(8),
        },
        opponent: { "main-deck": copies(5) },
      });
      const target = p.card(giantTortoise),
        targets = { "target-1": [target.objectId] },
        harmonies = p.cards(attuneWithTheWinds);
      p.activate(sinfoniaOfHope, { reservePayment: pay(2), targets });
      passEffectsStack(game);
      expect(stat(target, "life")).toBe(8);
      activateFor(livelyChorale, 2, { targets });
      passEffectsStack(game);
      if (expire) advanceToMain(game, p.id, game.state.turn.number);
      for (const [index, card] of harmonies.entries()) {
        const cost = matching && !expire && index === 0 ? 1 : 3;
        activateFor(card, cost);
        passEffectsStack(game);
        expect(object(target).counters.buff).toBe(index + 1);
      }
    });
