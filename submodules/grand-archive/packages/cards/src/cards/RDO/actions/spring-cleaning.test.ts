import { omenScenario } from "../../../testing/omen-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { springCleaning } from "./spring-cleaning.ts";
import { proveLineageFloatingMemory } from "../../../testing/lineage-floating-memory.ts";

/** @covers dZ0Y2ILgZW-a2 */
describe("Ciel Bonus Floating Memory", () => proveLineageFloatingMemory(springCleaning, "Ciel"));

/** @covers dZ0Y2ILgZW-a1 */
for (const size of [1, 2, 3, 5])
  for (const hasOmen of [false, true])
    it(`trades an existing omen for one of the top three and orders the rest at the bottom, deck=${size}, enabled=${hasOmen}`, () => {
      const { game, p, q, omens, object, pay } = omenScenario(
        springCleaning,
        [blitzMage, giantTortoise],
        {
          marked: hasOmen,
          reserve: 2,
          zones: { hand: [springCleaning], "main-deck": copies(size) },
          opponent: { banishment: [blitzMage] },
        },
      );
      const old = omens[0]!,
        deck = p.zone("main-deck"),
        seen = deck.slice(0, 3),
        chosen = seen.at(-1)!;
      p.activate(springCleaning, { reservePayment: pay(2) });
      passEffectsStack(game);
      if (!hasOmen) {
        expect(game.state.decision).toBeNull();
        expect(p.zone("main-deck")).toEqual(deck);
        return;
      }
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [q.card(blitzMage).objectId]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", [old.objectId]);
      passEffectsStack(game);
      expect(object(old).zone).toBe("graveyard");
      expect(object(old).counters.omen ?? 0).toBe(0);
      if (size > 3)
        expect(() => answerDecision(game, "resolve-effect-choice", [deck[3]!.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [chosen.objectId]);
      passEffectsStack(game);
      const rest = seen.slice(0, -1).reverse();
      if (rest.length > 1) {
        answerDecision(
          game,
          "resolve-effect-choice",
          rest.map((c) => c.objectId),
        );
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      expect(object(chosen).zone).toBe("banishment");
      expect(object(chosen).counters.omen).toBe(1);
      expect(p.zone("main-deck")).toEqual([...deck.slice(3), ...rest]);
    });
