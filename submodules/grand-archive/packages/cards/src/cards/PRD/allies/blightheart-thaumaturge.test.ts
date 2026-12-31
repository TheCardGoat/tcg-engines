import { transferObjects } from "../../../testing/entry-condition-response.ts";
import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { crystalOfArgus } from "../../DOA/items/crystal-of-argus.ts";
import { venousCore } from "../items/venous-core.ts";
import { pureCytosynth } from "./pure-cytosynth.ts";
import { blightheartThaumaturge } from "./blightheart-thaumaturge.ts";
import { it, expect } from "vitest";

/** @covers 2zCWq2DUDt-a1 */
for (const branch of ["ally", "item", "opponent", "lost", "gained", "absent"])
  for (const matching of [true, false])
    it(`checks Elysian control at resolution, ${branch}, matching=${matching}`, () => {
      const transfer = transferObjects("ITEM", branch === "lost" ? "opponent" : "controller");
      const { p, q, game, activateFor, object, stat } = cardScenario(blightheartThaumaturge, {
        matching,
        reserve: 3 + 1,
        zones: {
          field:
            branch === "ally"
              ? [pureCytosynth]
              : branch === "item" || branch === "lost"
                ? [venousCore]
                : [crystalOfArgus],
          hand: [blightheartThaumaturge, transfer],
          "main-deck": copies(5),
        },
        opponent: {
          field: branch === "gained" || branch === "opponent" ? [venousCore] : [],
          "main-deck": copies(5),
        },
      });
      const top = p.zone("main-deck")[0]!,
        source = p.card(blightheartThaumaturge),
        enabled = ["ally", "item", "gained"].includes(branch);
      activateFor(blightheartThaumaturge, 3);
      resolveEntryTop(game);
      expect(game.state.stack.some((item) => item.sourceId === source.objectId)).toBe(true);
      expect(object(top).zone).toBe("main-deck");
      if ((branch === "lost" || branch === "gained") && true) p.activate(transfer);
      passEffectsStack(game);
      expect(stat(source, "power")).toBe(enabled ? 4 : 2);
      advanceToMain(game, q.id);
      expect(stat(source, "power")).toBe(2);
    });
