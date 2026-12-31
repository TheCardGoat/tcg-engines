import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { speedPotion } from "../../RDO/items/speed-potion.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { pureCytosynth } from "../allies/pure-cytosynth.ts";
import { destinedEncounter } from "./destined-encounter.ts";
import { it, expect } from "vitest";

/** @covers 6F5hCQ8I9S-a1 */
for (const ally of [pureCytosynth, giantTortoise])
  for (const position of [6, 7])
    it(`draws into memory for a scavenged Elysian only, ${ally.slug}, position=${position}`, () => {
      const { p, game, activateFor } = cardScenario(destinedEncounter, {
        reserve: 4,
        zones: {
          hand: [destinedEncounter],
          "main-deck": [...copies(position - 1, speedPotion), ally, ...copies(3)],
        },
      });
      const deck = p.zone("main-deck");
      activateFor(destinedEncounter, 3);
      passEffectsStack(game);
      const bonus = position === 6 && ally === pureCytosynth;
      expect(p.zone("memory")).toHaveLength(bonus ? 4 : 3);
      expect(p.zone("main-deck")[0]).toEqual(deck[6 + Number(bonus)]);
      expect(p.zone("hand").some((c) => c.objectId === deck[position - 1]!.objectId)).toBe(
        position === 6,
      );
      if (bonus) expect(p.zone("memory")).toContainEqual(deck[6]);
    });
