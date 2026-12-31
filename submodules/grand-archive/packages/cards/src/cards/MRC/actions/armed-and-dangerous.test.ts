import { transferObjects } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { emeraldPistol } from "../weapons/emerald-pistol.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { armedAndDangerous } from "./armed-and-dangerous.ts";
import { it, expect } from "vitest";

/** @covers gs1Usdd5R2-a1 */
for (const count of [0, 1, 2, 3])
  for (const lose of [false, true])
    it(`counts only our Gun weapons at resolution and caps the draw at two, guns=${count}, lose=${lose}`, () => {
      const give = transferObjects("WEAPON", "opponent");
      const { game, p, q, object, activateFor } = cardScenario(armedAndDangerous, {
        reserve: 4,
        zones: {
          hand: [armedAndDangerous, give],
          field: [trainingSword, ...copies(count, emeraldPistol)],
          "main-deck": copies(7),
        },
        opponent: { field: [emeraldPistol] },
      });
      const deck = p.zone("main-deck"),
        n = lose ? 0 : Math.min(count, 2);
      activateFor(armedAndDangerous, 3);
      if (lose) p.activate(give);
      passEffectsStack(game);
      expect(p.zone("main-deck")).toEqual(deck.slice(n));
      for (const card of deck.slice(0, n)) expect(object(card).zone).toBe("hand");
      expect(q.zone("hand")).toHaveLength(0);
    });
