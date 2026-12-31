import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { waterfallSage } from "./waterfall-sage.ts";
import { it, expect } from "vitest";

/** @covers lbhW6j1bJN-a1 */
for (const matching of [true, false])
  it(`empowers on the first two attacks and adds three to only the third, class=${matching}`, () => {
    const { game, p, q, object, stat } = cardScenario(waterfallSage, {
      matching,
      zones: { field: [waterfallSage], "main-deck": copies(7) },
      opponent: { "main-deck": copies(7) },
    });
    const sage = p.card(waterfallSage),
      foe = q.zone("field")[0]!;
    for (const n of [1, 2, 3, 4]) {
      if (n > 1) advanceToMain(game, p.id, game.state.turn.number);
      const before = object(foe).damage;
      p.declareAttack(sage, foe);
      passEffectsStack(game);
      expect(game.state.players[p.id]!.states.empower ?? 0).toBe(matching && n < 3 ? n : 0);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage - before).toBe(matching && n === 3 ? 4 : 1);
      expect(stat(sage, "power")).toBe(1);
    }
  });
