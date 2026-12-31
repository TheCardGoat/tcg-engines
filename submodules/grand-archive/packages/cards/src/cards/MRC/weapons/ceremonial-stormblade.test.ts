import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { ceremonialStormblade } from "./ceremonial-stormblade.ts";
import { it, expect } from "vitest";

/** @covers au5sw9f8uq-a1 */
for (const matching of [false, true])
  for (const wind of [0, 1, 3])
    it(`adds durability to the sword for each friendly Wind ally, class=${matching}, wind=${wind}`, () => {
      const { p, q, game, object } = cardScenario(ceremonialStormblade, {
        matching,
        phase: "materialize",
        zones: {
          field: [giantTortoise, ...copies(wind, galesMare)],
          "material-deck": [ceremonialStormblade],
        },
        opponent: { field: [galesMare] },
      });
      const sword = p.card(ceremonialStormblade);
      p.materialize(sword);
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(object(sword).counters.durability).toBe(1 + (matching ? wind : 0));
      for (const ally of [...p.cards(galesMare), q.card(galesMare), p.card(giantTortoise)])
        expect(object(ally).counters.durability ?? 0).toBe(0);
    });
