import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { fractalOfWaves } from "./fractal-of-waves.ts";
import { it, expect } from "vitest";

/** @covers qVtWCAx3zb-a1 */
for (const level of [2, 3])
  for (const branch of ["accept", "decline", "other"])
    it(`triggers only for our level three upgrade, level=${level}, ${branch}`, () => {
      const champion = lineageTestChampion("Rai", 0),
        lineage = Array.from({ length: level - 1 }, (_, i) => lineageTestChampion("Rai", i + 1)),
        next = lineageTestChampion("Rai", level);
      const friendly = branch !== "other";
      const { game, p, q, object } = cardScenario(fractalOfWaves, {
        phase: "materialize",
        champion,
        lineage,
        zones: {
          field: friendly ? [fractalOfWaves] : [],
          "material-deck": [next],
          memory: copies(level),
          "main-deck": copies(5),
        },
        opponent: { field: friendly ? [] : [fractalOfWaves], "main-deck": copies(5) },
      });
      const owner = friendly ? p : q,
        source = owner.card(fractalOfWaves),
        top = owner.zone("main-deck").slice(0, 2);
      p.materialize(next);
      passEffectsStack(game);
      const sacrifice = friendly && level === 3 && branch === "accept";
      if (friendly && level === 3) answerDecision(game, "resolve-optional-effect", sacrifice);
      expect(object(source).zone).toBe(sacrifice ? "graveyard" : "field");
      expect(owner.zone("memory")).toHaveLength(sacrifice ? 2 : 0);
      for (const card of top) expect(object(card).zone).toBe(sacrifice ? "memory" : "main-deck");
      expect(currentDecision(game)).toBeUndefined();
    });
