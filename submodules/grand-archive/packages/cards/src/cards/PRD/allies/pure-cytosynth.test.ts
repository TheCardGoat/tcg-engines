import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { pureCytosynth } from "./pure-cytosynth.ts";
import { proveElysianAura } from "../../../testing/elysian-aura.ts";

/** @covers 172utOanGk-a2 */
describe("pure-cytosynth — Elysian Aura", () => {
  proveElysianAura(pureCytosynth);
});

/** @covers 172utOanGk-a3 */
for (const dante of [true, false])
  for (const water of [0, 1, 2, 3])
    it(`counts all Water cards in the graveyard after milling three, Dante=${dante}, milled Water=${water}`, () => {
      const { game, p, pay } = cardScenario(pureCytosynth, {
        reserve: 3,
        name: dante ? "Dante" : "Other",
        zones: {
          hand: [pureCytosynth],
          graveyard: [giantTortoise, blitzMage],
          "main-deck": [
            ...copies(water, giantTortoise),
            ...copies(3 - water, blitzMage),
            giantTortoise,
          ],
        },
        opponent: { graveyard: [giantTortoise] },
      });
      const deck = p.zone("main-deck"),
        graveyard = p.zone("graveyard");
      p.activate(pureCytosynth, { reservePayment: pay(3) });
      passEffectsStack(game);
      expect(p.zone("main-deck")).toEqual(deck.slice(dante ? 3 : 0));
      expect(new Set(p.zone("graveyard"))).toEqual(
        new Set([...graveyard, ...deck.slice(0, dante ? 3 : 0)]),
      );
      expect(game.state.players[p.id]!.states.empower ?? 0).toBe(dante ? 1 + water : 0);
    });
