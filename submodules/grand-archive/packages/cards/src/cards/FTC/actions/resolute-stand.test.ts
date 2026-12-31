import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { resoluteStand } from "./resolute-stand.ts";
import { proveUnitDamagePrevention } from "../../../testing/unit-damage-prevention.ts";

/** @covers o6gb0op3nq-a2 */
describe("resoluteStand prevention", () => {
  proveUnitDamagePrevention({
    card: resoluteStand,
    cost: 3,
    capacity: 3,
    combatOnly: true,
    everyInstance: true,
  });
});

/** @covers o6gb0op3nq-a1 */
for (const level of [1, 2, 3])
  for (const free of [false, true])
    it(`skips only the next draw after using the level-two waiver, level=${level}, free=${free}`, () => {
      const { p, q, game, pay, object } = cardScenario(resoluteStand, {
        level,
        reserve: 3,
        zones: { hand: [resoluteStand], "main-deck": copies(5) },
        opponent: { "main-deck": copies(5) },
      });
      const targets = { "target-1": [p.zone("field")[0]!.objectId] },
        source = p.card(resoluteStand);
      const use = () => p.activate(source, { targets, costOptionIndex: 1 });
      if (free && level < 2) {
        const before = game.state;
        expect(use).toThrow();
        expect(game.state).toEqual(before);
        return;
      }
      if (free) use();
      else p.activate(source, { targets, reservePayment: pay(3) });
      expect(p.zone("memory")).toHaveLength(free ? 0 : 3);
      passEffectsStack(game);
      expect(object(source).zone).toBe("graveyard");
      advanceToMain(game, q.id);
      expect(q.zone("main-deck")).toHaveLength(4);
      advanceToMain(game, p.id);
      expect(p.zone("main-deck")).toHaveLength(free ? 5 : 4);
      advanceToMain(game, p.id, game.state.turn.number);
      expect(p.zone("main-deck")).toHaveLength(free ? 4 : 3);
    });
