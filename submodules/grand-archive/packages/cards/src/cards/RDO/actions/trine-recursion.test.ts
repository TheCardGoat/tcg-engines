import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trineRecursion } from "./trine-recursion.ts";
import { it, expect } from "vitest";

/** @covers dwZvL9K0Ke-a1 */
for (const opponent of [true, false])
  for (const size of [0, 1, 2, 5])
    it(`puts the chosen graveyard card third from the top of its owner's deck, opponent=${opponent}, deck size=${size}`, () => {
      const { game, p, q, object, activateFor, pay } = cardScenario(trineRecursion, {
        reserve: 2,
        zones: {
          hand: [trineRecursion],
          graveyard: [giantTortoise],
          "main-deck": copies(size, grayWolf),
        },
        opponent: {
          field: [blitzMage],
          graveyard: [giantTortoise],
          "main-deck": copies(size, grayWolf),
        },
      });
      const owner = opponent ? q : p,
        other = opponent ? p : q,
        card = owner.card(giantTortoise);
      const deck = owner.zone("main-deck"),
        untouched = other.zone("main-deck");
      expect(() =>
        p.activate(trineRecursion, {
          reservePayment: pay(1),
          targets: { "target-card": [q.card(blitzMage).objectId] },
        }),
      ).toThrow();
      activateFor(trineRecursion, 1, { targets: { "target-card": [card.objectId] } });
      expect(object(card).zone).toBe("graveyard");
      const copy = resumeScenario(game);
      for (const active of [game, copy.game]) {
        passEffectsStack(active);
        expect(active.player(owner.id).zone("main-deck")).toEqual([
          ...deck.slice(0, 2),
          card,
          ...deck.slice(2),
        ]);
        expect(active.player(other.id).zone("main-deck")).toEqual(untouched);
        expect(active.state.objects[card.objectId]!.facing).toBe("face-down");
      }
    });
