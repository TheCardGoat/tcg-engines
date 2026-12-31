import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { livelyChorale } from "./lively-chorale.ts";
import { resonatingFugue } from "./resonating-fugue.ts";
import { it, expect } from "vitest";

/** @covers optpu3fubb-a1 */
for (const matching of [false, true])
  for (const first of [true, false])
    it(`switches stats after all other modifiers regardless of timestamp, class=${matching}, first=${first}`, () => {
      const { p, q, game, stat, pay, activateFor } = cardScenario(resonatingFugue, {
        matching,
        reserve: 7,
        zones: {
          field: [giantTortoise, blitzMage],
          hand: [resonatingFugue, livelyChorale],
          "main-deck": copies(6),
        },
        opponent: { field: [giantTortoise], "main-deck": copies(5) },
      });
      const target = p.card(giantTortoise),
        targets = { "target-1": [target.objectId] },
        cost = matching ? 2 : 4;
      for (const bad of [p.card(blitzMage), q.card(giantTortoise)])
        expect(() =>
          p.activate(resonatingFugue, {
            targets: { "target-1": [bad.objectId] },
            reservePayment: pay(cost),
          }),
        ).toThrow();
      const life = () => {
        p.activate(livelyChorale, { targets, reservePayment: pay(2) });
        passEffectsStack(game);
      };
      if (!first) life();
      activateFor(resonatingFugue, cost, { targets });
      passEffectsStack(game);
      expect(stat(target, "life")).toBe(1);
      expect(stat(target, "power")).toBe(first ? 6 : 9);
      if (first) life();
      expect(stat(target, "power")).toBe(9);
      expect(stat(target, "life")).toBe(1);
      advanceToMain(game, q.id);
      expect(stat(target, "life")).toBe(6);
      expect(stat(target, "power")).toBe(1);
    });
