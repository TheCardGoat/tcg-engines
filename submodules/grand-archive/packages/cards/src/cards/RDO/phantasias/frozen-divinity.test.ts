import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { frozenDivinity } from "./frozen-divinity.ts";
import { it, expect } from "vitest";

/** @covers 1PrDQ1EX0F-a1 */
/** @covers 1PrDQ1EX0F-a2 */
/** @covers 1PrDQ1EX0F-a3 */
for (const level of [1, 2])
  for (const friendly of [true, false])
    it(`replaces only an opposing base-level-two upgrade, previous level=${level}, friendly=${friendly}`, () => {
      const base = lineageTestChampion("Divinity", 0),
        lineage = Array.from({ length: level }, (_, i) => lineageTestChampion("Divinity", i + 1)),
        next = lineageTestChampion("Divinity", level + 1);
      const { game, p, q, object, stat } = cardScenario(frozenDivinity, {
        phase: "materialize",
        champion: base,
        lineage,
        zones: {
          field: friendly ? [frozenDivinity] : [],
          memory: copies(level + 1),
          "material-deck": [next],
          "main-deck": copies(6),
        },
        opponent: { field: friendly ? [] : [frozenDivinity], "main-deck": copies(6) },
      });
      const hero = p.card(base),
        source = (friendly ? p : q).card(frozenDivinity),
        upgrade = p.card(next),
        top = p.zone("main-deck")[0]!;
      const denied = !friendly && level === 2,
        paid = friendly && level === 2;
      p.materialize(next);
      expect(p.zone("memory")).toHaveLength(0);
      passEffectsStack(game);
      expect(stat(hero, "level")).toBe(denied ? level : level + 1);
      expect(object(upgrade).zone).toBe(denied ? "material-deck" : "inner-lineage");
      expect(object(source).zone).toBe(paid ? "graveyard" : "field");
      expect(object(top).zone).toBe(paid ? "memory" : "main-deck");
      advanceToPhase(game, p.id, "end");
      passEffectsStack(game);
      expect(object(source).zone).toBe(paid ? "graveyard" : "field");
      if (!paid) {
        advanceToPhase(game, friendly ? p.id : q.id, "end", game.state.turn.number);
        passEffectsStack(game);
        expect(object(source).zone).toBe("graveyard");
      }
    });
