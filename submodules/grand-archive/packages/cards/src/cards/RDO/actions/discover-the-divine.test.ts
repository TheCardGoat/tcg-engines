import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { discoverTheDivine } from "./discover-the-divine.ts";
import { it, expect } from "vitest";

/** @covers YJacXvwTiX-a1 */
for (const amount of [4 - 1, 4, 4 + 1])
  for (const accept of [true, false])
    it(`requires all 4 enlighten counters before paying for the benefit, available=${amount}, accept=${accept}`, () => {
      const gain = entryConditionResponse("enlighten", {
        kind: "add-counter",
        subject: { kind: "champion", player: "controller" },
        counter: "enlighten",
        amount,
      });
      const successor = lineageTestChampion("Successor", 1);
      const { game, p, object, stat, activateFor } = cardScenario(discoverTheDivine, {
        reserve: 4,
        zones: {
          hand: [gain, discoverTheDivine],
          "main-deck": copies(3),
          "material-deck": [successor],
        },
        opponent: { "main-deck": copies(3) },
      });
      const hero = p.zone("field")[0]!;
      p.activate(gain);
      passEffectsStack(game);
      activateFor(discoverTheDivine, 3);
      passEffectsStack(game);
      if (amount >= 4 || currentDecision(game)) {
        answerDecision(game, "resolve-optional-effect", accept);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      const paid = accept && amount >= 4;
      expect(object(hero).counters.enlighten ?? 0).toBe(amount - (paid ? 4 : 0));
      expect(stat(hero, "level")).toBe(paid ? 1 : 0);
      if (paid) expect(object(hero).activeDefinitionId).toBe(successor.canonicalId);
      expect(p.zone("material-deck")).toHaveLength(paid ? 0 : 1);
      expect(p.zone("memory")).toHaveLength(3);
    });
