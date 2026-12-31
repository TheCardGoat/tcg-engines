import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { intoTheFray } from "./into-the-fray.ts";

/** @covers tu9agwj4f1-a2 */
describe("Into the Fray — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: intoTheFray });
});

/** @covers tu9agwj4f1-a1 */
for (const others of [0, 1, 3])
  for (const mode of ["choose", "skip", "before", "after"])
    it(`counts only our other allies at resolution, others=${others}, ${mode}`, () => {
      const { game, p, q, stat, pay } = cardScenario(intoTheFray, {
        reserve: 5,
        zones: {
          field: [giantTortoise, ...copies(others, blitzMage), trainingSword],
          hand: [intoTheFray, reclaim],
          "main-deck": copies(5),
        },
        opponent: { field: [blitzMage], "main-deck": copies(5) },
      });
      const target = p.card(giantTortoise),
        extra = p.cards(blitzMage)[0];
      for (const refs of [[q.card(blitzMage)], [p.card(trainingSword)], [target, target]])
        expect(() =>
          p.activate(intoTheFray, {
            targets: { "target-1": refs.map((ref) => ref.objectId) },
            reservePayment: pay(2),
          }),
        ).toThrow();
      const remove = () => {
        if (extra)
          p.activate(reclaim, {
            targets: { "target-1": [extra.objectId] },
            reservePayment: pay(2),
          });
      };
      p.activate(intoTheFray, {
        targets: { "target-1": mode === "skip" ? [] : [target.objectId] },
        reservePayment: pay(2),
      });
      if (mode === "before") remove();
      passEffectsStack(game);
      const bonus = mode === "skip" ? 0 : others - (extra && mode === "before" ? 1 : 0);
      expect(stat(target, "power")).toBe(1 + bonus);
      if (mode === "after") {
        remove();
        passEffectsStack(game);
        expect(stat(target, "power")).toBe(1 + bonus);
      }
      advanceToMain(game, q.id);
      expect(stat(target, "power")).toBe(1);
    });
