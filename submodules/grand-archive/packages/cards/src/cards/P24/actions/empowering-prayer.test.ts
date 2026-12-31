import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { empoweringPrayer } from "./empowering-prayer.ts";
import { it, expect } from "vitest";

/** @covers yfzk96yd60-a1 */
for (const level of [0, 1, 3])
  for (const inMemory of [0, 1, 2, 3])
    it(`checks the increased level against memory after payment, level=${level}, prior memory=${inMemory}`, () => {
      const { game, p, q, object, stat, activateFor } = cardScenario(empoweringPrayer, {
        reserve: 3,
        level,
        zones: { memory: copies(inMemory), hand: [empoweringPrayer], "main-deck": copies(6) },
        opponent: { "main-deck": copies(5) },
      });
      const hero = p.zone("field")[0]!,
        top = p.zone("main-deck")[0]!;
      activateFor(empoweringPrayer, 2);
      passEffectsStack(game);
      expect(stat(hero, "level")).toBe(level + 2);
      expect(object(top).zone).toBe(level === inMemory ? "hand" : "main-deck");
      advanceToMain(game, q.id);
      expect(stat(hero, "level")).toBe(level);
    });
