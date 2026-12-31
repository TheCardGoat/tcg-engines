import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { plageAuxHomards } from "./plage-aux-homards.ts";
import { proveEntryMill } from "../../../testing/entry-mill.ts";

/** @covers s25QNTvfem-a1 */
describe("plage-aux-homards — entry mill", () => proveEntryMill(plageAuxHomards, 2, "self"));

/** @covers s25QNTvfem-a2 */
for (const matching of [true, false])
  for (const water of [3, 4, 5])
    it(`gives one life to each friendly Animal and Beast at Deluge 4, water=${water}, class=${matching}`, () => {
      const { p, q, stat } = cardScenario(plageAuxHomards, {
        matching,
        zones: {
          field: [plageAuxHomards, giantTortoise, grayWolf, blitzMage],
          graveyard: [...copies(water, waterBarrier), blitzMage],
        },
        opponent: { field: [giantTortoise, grayWolf], graveyard: copies(4, waterBarrier) },
      });
      const bonus = Number(water >= 4 && matching);
      expect(
        [
          p.card(giantTortoise),
          p.card(grayWolf),
          p.card(blitzMage, { zone: "field" }),
          q.card(giantTortoise),
          q.card(grayWolf),
        ].map((c) => stat(c, "life")),
      ).toEqual([6 + bonus, 2 + bonus, 1, 6, 2]);
    });
