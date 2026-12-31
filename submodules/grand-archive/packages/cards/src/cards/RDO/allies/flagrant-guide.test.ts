import {
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { aeneanWard } from "../../PRD/actions/aenean-ward.ts";
import { flagrantGuide } from "./flagrant-guide.ts";
import { it, expect } from "vitest";

/** @covers Ox449xU5yO-a1 */
for (const level of [1, 2, 3])
  for (const branch of ["level", "decline", "unavailable", "bonus"])
    it(`deals unpreventable damage only after leveling and uses the new base level, ${branch}, level=${level}`, () => {
      const prior = Array.from({ length: level - 1 }, (_, i) =>
        enableAllTestElements(lineageTestChampion("Rai", i + 1)),
      );
      const next = grantTestChampionLevel(
        lineageTestChampion("Rai", level),
        branch === "bonus" ? 2 : 0,
      );
      const { game, p, object, pay, stat } = cardScenario(flagrantGuide, {
        name: "Rai",
        lineage: prior,
        reserve: 4,
        zones: {
          hand: [flagrantGuide, aeneanWard],
          "material-deck": branch === "unavailable" ? [] : [next],
        },
      });
      const hero = p.zone("field")[0]!;
      p.activate(aeneanWard, { targets: { "target-1": [hero.objectId] }, reservePayment: pay(1) });
      passEffectsStack(game);
      p.activate(flagrantGuide, { reservePayment: pay(3) });
      passEffectsStack(game);
      if (branch !== "unavailable" || currentDecision(game))
        answerDecision(game, "resolve-optional-effect", branch !== "decline");
      passEffectsStack(game);
      const success = branch === "level" || branch === "bonus";
      expect(stat(hero, "level")).toBe(success ? level + (branch === "bonus" ? 2 : 0) : level - 1);
      expect(object(hero).damage).toBe(success ? 6 + 4 * level : 0);
      expect(p.zone("memory")).toHaveLength(4);
      expect(game.state.eventHistory.filter((e) => e.type === "damage-marked")).toHaveLength(
        success ? 1 : 0,
      );
      if (success)
        expect(game.state.eventHistory.find((e) => e.type === "damage-marked")).toMatchObject({
          preventable: false,
          sourceId: p.card(flagrantGuide).objectId,
        });
    });
