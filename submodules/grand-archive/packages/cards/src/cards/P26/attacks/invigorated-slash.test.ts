import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { attackScenario } from "../../../testing/attack-scenario.ts";
import { advanceToMain } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { invigoratedSlash } from "./invigorated-slash.ts";
import { it, expect } from "vitest";

/** @covers W1g0hNzXAC-a1 */
for (const branch of ["current", "earlier", "skipped"])
  it(`checks the current turn's actual level-up, ${branch}`, () => {
    const next = lineageTestChampion("Jin", 1);
    const { game, p, attack, foe, hero, object, stat } = attackScenario(invigoratedSlash, 2, {
      phase: "materialize",
      name: "Jin",
      zones: { memory: copies(1), "material-deck": [next], "main-deck": copies(5) },
      opponent: { "main-deck": copies(5) },
    });
    if (branch !== "skipped") p.materialize(next);
    advanceToMain(game, p.id);
    if (branch === "earlier") advanceToMain(game, p.id, game.state.turn.number);
    expect(stat(hero, "level")).toBe(branch === "skipped" ? 0 : 1);
    attack();
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(branch === "current" ? 4 : 2);
  });
