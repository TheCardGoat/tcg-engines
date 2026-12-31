import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { boltOfDiamonds } from "../../SP4/actions/bolt-of-diamonds.ts";
import { empoweringEnlightenment } from "./empowering-enlightenment.ts";
import { it, expect } from "vitest";

/** @covers bo0n07e53e-a1 */
it("adds one enlighten and empowers the next Spell only, including its level discount", () => {
  const { game, p, q, object, stat, pay, activateFor } = cardScenario(empoweringEnlightenment, {
    reserve: 5,
    zones: { hand: [empoweringEnlightenment, boltOfDiamonds, boltOfDiamonds] },
  });
  const hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!,
    targets = { "target-1": [foe.objectId] },
    bolts = p.cards(boltOfDiamonds);
  p.activate(empoweringEnlightenment, { reservePayment: pay(2) });
  passEffectsStack(game);
  expect(object(hero).counters.enlighten).toBe(1);
  expect(stat(hero, "level")).toBe(0);
  expect(game.state.players[p.id]!.states.empower).toBe(2);
  for (const [index, bolt] of bolts.entries()) {
    activateFor(bolt, index * 2, { targets });
    expect(game.state.stack.at(-1)?.championLevelModifier).toBe(index ? 0 : 2);
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(0);
    passEffectsStack(game);
    expect(object(foe).damage).toBe(index + 1);
  }
});
