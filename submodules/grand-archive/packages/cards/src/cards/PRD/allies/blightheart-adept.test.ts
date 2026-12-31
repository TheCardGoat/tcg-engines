import { transferObjects } from "../../../testing/entry-condition-response.ts";
import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { crystalOfArgus } from "../../DOA/items/crystal-of-argus.ts";
import { venousCore } from "../items/venous-core.ts";
import { pureCytosynth } from "./pure-cytosynth.ts";
import { blightheartAdept } from "./blightheart-adept.ts";
import { it, expect } from "vitest";

/** @covers 71k4YomVjX-a1 */
for (const branch of ["ally", "item", "opponent", "lost", "gained", "absent"])
  for (const matching of [true, false])
    it(`checks Elysian control at resolution, ${branch}, matching=${matching}`, () => {
      const transfer = transferObjects("ITEM", branch === "lost" ? "opponent" : "controller");
      const { p, q, game, activateFor, object } = cardScenario(blightheartAdept, {
        matching,
        reserve: 2 + 1,
        zones: {
          field:
            branch === "ally"
              ? [pureCytosynth]
              : branch === "item" || branch === "lost"
                ? [venousCore]
                : [crystalOfArgus],
          hand: [blightheartAdept, transfer],
          "main-deck": copies(5),
        },
        opponent: {
          field: branch === "gained" || branch === "opponent" ? [venousCore] : [],
          "main-deck": copies(5),
        },
      });
      const top = p.zone("main-deck")[0]!,
        source = p.card(blightheartAdept),
        enabled = ["ally", "item", "gained"].includes(branch);
      activateFor(blightheartAdept, 2);
      resolveEntryTop(game);
      expect(game.state.stack.some((item) => item.sourceId === source.objectId)).toBe(matching);
      expect(object(top).zone).toBe("main-deck");
      if ((branch === "lost" || branch === "gained") && matching) p.activate(transfer);
      passEffectsStack(game);
      expect(object(top).zone).toBe(enabled && matching ? "memory" : "main-deck");
      expect(p.zone("memory")).toHaveLength(enabled && matching ? 3 : 2);
      expect(q.zone("memory")).toHaveLength(0);
    });
