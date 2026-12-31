import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { protectorRaccoon } from "../allies/protector-raccoon.ts";
import { describe, it, expect } from "vitest";
import { lotorTrinket } from "./lotor-trinket.ts";
import { proveEntryRaccoonScavenge } from "../../../testing/entry-raccoon-scavenge.ts";

/** @covers o6tBGQeC33-a2 */
describe("Lotor Trinket — Raccoon scavenge", () => proveEntryRaccoonScavenge(lotorTrinket, true));

/** @covers o6tBGQeC33-a1 */
for (const matching of [true, false])
  for (const empty of [true, false])
    it(`checks all opponents and boosts friendly Raccoon allies only, class=${matching}, third graveyard empty=${empty}`, () => {
      const { p, q, stat } = pantheon(lotorTrinket, {
        matching,
        zones: { field: [lotorTrinket, protectorRaccoon, giantTortoise] },
        second: { graveyard: copies(1), field: [protectorRaccoon] },
        third: { graveyard: copies(empty ? 0 : 1) },
      });
      expect(stat(p.card(protectorRaccoon), "power")).toBe(1 + Number(empty && matching));
      expect(stat(p.card(giantTortoise), "power")).toBe(1);
      expect(stat(q.card(protectorRaccoon), "power")).toBe(1);
    });
