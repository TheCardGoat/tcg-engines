import { omenScenario } from "../../../testing/omen-scenario.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { goldenCheckmate } from "../../RDO/attacks/golden-checkmate.ts";
import { foldedShadows } from "./folded-shadows.ts";
import { it, expect } from "vitest";

/** @covers HL4Q3UBoH8-a1 */
for (const bonus of [false, true])
  for (const cost of [2, 3, 4])
    it(`grants stealth and spellshroud at 33 total omen cost, Ciel=${bonus}, cost=${30 + cost}`, () => {
      const extra = cost === 2 ? sparkAlight : cost === 3 ? nascentBlast : giantTortoise;
      const { game, object, hero, foe } = omenScenario(
        foldedShadows,
        [...copies(2, goldenCheckmate), extra],
        {
          name: bonus ? "Ciel" : "Other",
          zones: { field: [foldedShadows] },
          opponent: { banishment: [goldenCheckmate] },
        },
      );
      for (const keyword of ["stealth", "spellshroud"]) {
        const has = (unit: typeof hero) =>
          grandArchiveObjectActiveKeywords(game.program, game.state, object(unit)).some(
            (k) => k.name === keyword,
          );
        expect(has(hero)).toBe(bonus && cost >= 3);
        expect(has(foe)).toBe(false);
      }
    });
