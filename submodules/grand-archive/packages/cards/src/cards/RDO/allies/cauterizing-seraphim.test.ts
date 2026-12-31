import { playImbueEntry } from "../../../testing/imbued-entry.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { lustrousSlime } from "../../P24/allies/lustrous-slime.ts";
import { galesMare } from "./gales-mare.ts";
import { imperialSentry } from "../../P24/allies/imperial-sentry.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { stormSlime } from "../../P24/allies/storm-slime.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { cauterizingSeraphim } from "./cauterizing-seraphim.ts";

/** @covers TYlWgIYsq3-a1 */
describe("Cauterizing Seraphim — Imbue keyword", () => {
  proveImbueKeyword({
    card: cauterizingSeraphim,
    cost: { kind: "reserve", amount: 4 },
    threshold: 0,
    requirement: "advanced",
    declaredX: 1,
  });
});

/** @covers TYlWgIYsq3-a2 */
for (const x of [1, 2, 4])
  for (const enough of [true, false])
    it(`deals the chosen Imbue X to other Norm and basic allies only, X=${x}, enough=${enough}`, () => {
      const { game, p, q, object, source, imbued } = playImbueEntry(
        cauterizingSeraphim,
        stormSlime,
        4,
        enough ? x : x - 1,
        true,
        {
          zones: { field: [giantTortoise, imperialSentry] },
          opponent: { field: [galesMare, lustrousSlime, blitzMage] },
        },
        x,
      );
      const n = enough ? x : 0;
      expect(imbued).toBe(enough);
      expect(object(source).zone).toBe("field");
      expect(game.markedDamage(source.objectId)).toBe(0);
      expect(game.markedDamage(p.card(giantTortoise).objectId)).toBe(n);
      for (const ally of [p.card(imperialSentry), q.card(galesMare)]) {
        if (n >= 3) expect(object(ally).zone).toBe("graveyard");
        else expect(game.markedDamage(ally.objectId)).toBe(n);
      }
      expect(object(q.card(blitzMage)).zone).toBe(enough ? "graveyard" : "field");
      expect(game.markedDamage(q.card(lustrousSlime).objectId)).toBe(0);
      expect(object(q.zone("field")[0]!).damage).toBe(0);
    });
