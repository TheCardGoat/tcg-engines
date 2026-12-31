import { playImbueEntry } from "../../../testing/imbued-entry.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { stormSlime } from "../../P24/allies/storm-slime.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { reverentSeraphim } from "./reverent-seraphim.ts";

/** @covers e5r6eVzpkD-a1 */
describe("Reverent Seraphim — Imbue keyword", () => {
  proveImbueKeyword({
    card: reverentSeraphim,
    cost: { kind: "reserve", amount: 3 },
    threshold: 2,
    requirement: "advanced",
  });
});

/** @covers e5r6eVzpkD-a2 */
for (const count of [1, 2, 3])
  for (const reveal of [true, false])
    it(`reduces other allies on both sides only while imbued, advanced=${count}, reveal=${reveal}`, () => {
      const { game, p, q, stat, source, imbued } = playImbueEntry(
        reverentSeraphim,
        stormSlime,
        3,
        count,
        reveal,
        { zones: { field: [blitzMage] }, opponent: { field: [giantTortoise] } },
      );
      const active = reveal && count >= 2;
      expect(imbued).toBe(active);
      expect(
        [source, p.card(blitzMage), q.card(giantTortoise)].map((c) => stat(c, "power")),
      ).toEqual([0, 3 - Number(active), 1 - Number(active)]);
      const foe = q.zone("field")[0]!;
      p.declareAttack(blitzMage, foe);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(foe.objectId)).toBe(3 - Number(active));
    });
