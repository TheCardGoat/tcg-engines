import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { apostleOfTheWoods } from "./apostle-of-the-woods.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";

/** @covers sg2ghTKuDt-a1 */
describe("Apostle of the Woods Pride", () => {
  provePrideAlly({ card: apostleOfTheWoods, power: 3, pride: 3 });
});

/** @covers sg2ghTKuDt-a2 */
for (const matching of [true, false])
  for (const allies of [1, 2, 3])
    it(`temporarily removes Pride and checks units including the enemy champion, class=${matching}, allies=${allies}`, () => {
      const { game, p, q, stat, object, activateFor } = cardScenario(apostleOfTheWoods, {
        matching,
        reserve: 4,
        level: 0,
        zones: { hand: [apostleOfTheWoods], "main-deck": copies(5) },
        opponent: {
          field: [trainingSword, ...copies(allies, giantTortoise)],
          "main-deck": copies(5),
        },
      });
      const source = p.card(apostleOfTheWoods),
        foe = q.zone("field")[0]!,
        buff = matching && allies >= 2 ? 1 : 0;
      activateFor(apostleOfTheWoods, 3);
      passEffectsStack(game);
      const pride = () =>
        grandArchiveObjectActiveKeywords(game.program, game.state, object(source)).some(
          (k) => k.name === "pride",
        );
      expect(pride()).toBe(!matching);
      expect(stat(source, "power")).toBe(3 + buff);
      const attack = () => p.declareAttack(source, foe);
      if (matching) {
        attack();
        game.resolveCombatWithoutRetaliation();
        expect(object(foe).damage).toBe(3 + buff);
      } else expect(attack).toThrow();
      advanceToMain(game, p.id, game.state.turn.number);
      expect(pride()).toBe(true);
      expect(attack).toThrow();
      expect(object(source).counters.buff ?? 0).toBe(buff);
    });
