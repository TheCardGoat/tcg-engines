import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { pouvoirAbsolu } from "./pouvoir-absolu.ts";
import { it, expect } from "vitest";

/** @covers OylAWd6Tew-a1 */
for (const bonus of [true, false])
  for (const n of [6, 12])
    it(`marks the available top ten and permits activating an omen on a later turn, Ciel=${bonus}, deck=${n}`, () => {
      const { game, p, object, activateFor } = cardScenario(pouvoirAbsolu, {
        name: bonus ? "Ciel" : "Other",
        reserve: 14,
        zones: { hand: [pouvoirAbsolu], banishment: copies(1), "main-deck": copies(n) },
        opponent: { "main-deck": copies(2) },
      });
      const deck = p.zone("main-deck"),
        prior = p.zone("banishment")[0]!;
      activateFor(pouvoirAbsolu, 13);
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(p.zone("main-deck")).toEqual(bonus ? deck.slice(10) : deck);
      const chosen = deck[0]!;
      for (const card of deck.slice(0, 10))
        expect(object(card).counters.omen ?? 0).toBe(Number(bonus));
      expect(() => p.activate(prior)).toThrow();
      if (!bonus) return;
      if (n > 10) advanceToMain(game, p.id, game.state.turn.number);
      p.activate(chosen);
      passEffectsStack(game);
      expect(object(chosen).zone).toBe("field");
      expect(object(chosen).counters.omen ?? 0).toBe(0);
    });
