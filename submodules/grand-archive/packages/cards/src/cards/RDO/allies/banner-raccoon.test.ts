import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { protectorRaccoon } from "./protector-raccoon.ts";
import { bannerRaccoon } from "./banner-raccoon.ts";
import { it, expect } from "vitest";

/** @covers fe3AaA7Qt3-a1 */
for (const matching of [true, false])
  for (const empty of [true, false])
    it(`checks all opponents and boosts friendly Raccoon allies only, class=${matching}, third graveyard empty=${empty}`, () => {
      const { p, q, stat } = pantheon(bannerRaccoon, {
        matching,
        zones: { field: [bannerRaccoon, protectorRaccoon, giantTortoise] },
        second: { graveyard: copies(1), field: [protectorRaccoon] },
        third: { graveyard: copies(empty ? 0 : 1) },
      });
      expect(stat(p.card(protectorRaccoon), "power")).toBe(1 + Number(empty));
      expect(stat(p.card(giantTortoise), "power")).toBe(1);
      expect(stat(q.card(protectorRaccoon), "power")).toBe(1);
      expect(stat(p.card(bannerRaccoon), "power")).toBe(1);
    });
