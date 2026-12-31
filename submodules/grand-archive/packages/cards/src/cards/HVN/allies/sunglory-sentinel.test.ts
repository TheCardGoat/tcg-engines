import { advanceToMain } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassFoster } from "../../../testing/class-foster.ts";
import { sunglorySentinel } from "./sunglory-sentinel.ts";

/** @covers a3v1ybmvpb-a1 */
describe("sunglory-sentinel — Class Bonus Foster", () => proveClassFoster(sunglorySentinel));

/** @covers a3v1ybmvpb-a2 */
for (const matching of [false, true])
  for (const champion of [true, false])
    it(`gains two power only during a fostered attack on a champion, matching=${matching}, champion=${champion}`, () => {
      const { p, q, game, object, stat } = cardScenario(sunglorySentinel, {
        matching,
        firstPlayer: "playerTwo",
        zones: { field: [sunglorySentinel], "main-deck": copies(5) },
        opponent: { field: [giantTortoise], "main-deck": copies(5) },
      });
      const ally = p.card(sunglorySentinel),
        foe = champion ? q.zone("field")[0]! : q.card(giantTortoise);
      advanceToMain(game, p.id);
      expect(object(ally).states.has("fostered")).toBe(matching);
      expect(stat(ally, "power")).toBe(1);
      p.declareAttack(ally, foe);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(foe.objectId)).toBe(champion && matching ? 3 : 1);
      expect(stat(ally, "power")).toBe(1);
    });
