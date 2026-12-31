import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { siphoningFractal } from "../../MRC/phantasias/siphoning-fractal.ts";
import { maidenOfShimmeringAir } from "../phantasias/maiden-of-shimmering-air.ts";
import { dissonantFractal } from "../phantasias/dissonant-fractal.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { diaoChanDreamingWish } from "./diao-chan-dreaming-wish.ts";

/** @covers pknaxnn0xo-a1 */
describe("Diao Chan, Dreaming Wish — Lineage restriction", () => {
  proveChampionLineage({
    card: diaoChanDreamingWish,
    lineageName: "Diao Chan",
    level: 2,
    memoryCost: 2,
  });
});

/** @covers pknaxnn0xo-a2 */
for (const glimmer of [0, 1, 3, 5])
  for (const position of ["top", "inner", "absent"])
    it(`raises only the lineage host to the friendly phantasia count on its own end phase, glimmer=${glimmer}, position=${position}`, () => {
      const setup = entryConditionResponse("put-glimmer", {
        kind: "add-counter",
        subject: { kind: "champion", player: "controller" },
        counter: { named: "glimmer" },
        amount: glimmer,
      });
      const base = lineageTestChampion("Diao Chan", 0);
      const { p, q, game, object } = cardScenario(diaoChanDreamingWish, {
        champion: base,
        lineage: [
          lineageTestChampion("Diao Chan", 1),
          ...(position === "absent" ? [] : [diaoChanDreamingWish]),
          ...(position === "inner" ? [lineageTestChampion("Diao Chan", 3)] : []),
        ],
        zones: {
          field: [dissonantFractal, maidenOfShimmeringAir, siphoningFractal, blitzMage],
          hand: [setup],
          "main-deck": copies(5),
        },
        opponent: { field: copies(4, dissonantFractal), "main-deck": copies(5) },
      });
      const hero = p.card(base),
        count = () => object(hero).counters["named:glimmer"] ?? 0;
      p.activate(setup);
      passEffectsStack(game);
      expect(count()).toBe(glimmer);
      advanceToPhase(game, p.id, "end");
      passEffectsStack(game);
      expect(count()).toBe(position === "absent" ? glimmer : Math.max(glimmer, 3));
      expect(object(q.zone("field")[0]!).counters["named:glimmer"] ?? 0).toBe(0);
      advanceToPhase(game, q.id, "end");
      passEffectsStack(game);
      expect(count()).toBe(position === "absent" ? glimmer : Math.max(glimmer, 3));
    });
