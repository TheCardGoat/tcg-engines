import { slateWhetstone } from "../../P24/items/slate-whetstone.ts";
import { sheenScenario } from "../../../testing/fractured-memories-fixture.ts";
import { answerDecision, passEffectsStack, advanceToPhase } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { seepIntoTheMind } from "../../P25/actions/seep-into-the-mind.ts";
import { infiniteScintillation } from "./infinite-scintillation.ts";
import { it, expect } from "vitest";

/** @covers tC7GrWnlR5-a1 */
for (const n of [0, 1, 2])
  for (const ally of [true, false])
    it(`moves the target's sheen and deals one plus the amount moved, groups=${n}, ally=${ally}`, () => {
      const { game, p, q, object, pay, foe, count } = sheenScenario(0, {
        reserve: 8,
        zones: { hand: [infiniteScintillation, ...copies(n, seepIntoTheMind)] },
        opponent: { field: [giantTortoise] },
      });
      const target = ally ? q.card(giantTortoise) : foe;
      for (const spell of p.cards(seepIntoTheMind)) {
        p.activate(spell, { reservePayment: pay(3), targets: { "target-player": [q.id] } });
        passEffectsStack(game);
        answerDecision(game, "resolve-effect-choice", [target.objectId]);
        passEffectsStack(game);
      }
      expect(object(target).counters["named:sheen"] ?? 0).toBe(3 * n);
      p.activate(infiniteScintillation, {
        targets: { "target-unit": [target.objectId] },
        reservePayment: pay(2),
      });
      expect(count()).toBe(0);
      passEffectsStack(game);
      expect(count()).toBe(3 * n);
      expect(object(target).counters["named:sheen"] ?? 0).toBe(0);
      if (ally && n === 2) expect(object(target).zone).toBe("graveyard");
      else expect(game.markedDamage(target.objectId)).toBe(1 + 3 * n);
    });

/** @covers tC7GrWnlR5-a2 */
for (const sheen of [5, 6, 7])
  it(`offers Floating Memory from the graveyard only at six sheen, sheen=${sheen}`, () => {
    const { game, p, object } = sheenScenario(sheen, {
      zones: { graveyard: [infiniteScintillation], "material-deck": [slateWhetstone] },
    });
    const source = p.card(infiniteScintillation);
    advanceToPhase(game, p.id, "materialize", game.state.turn.number);
    const use = () => p.materialize(slateWhetstone, { floatingMemoryCardIds: [source.objectId] });
    if (sheen < 6) {
      const before = game.state;
      expect(use).toThrow();
      expect(game.state).toEqual(before);
    } else {
      const memory = p.zone("memory");
      use();
      expect(object(source).zone).toBe("banishment");
      expect(p.zone("memory")).toEqual(memory);
      passEffectsStack(game);
      expect(object(p.card(slateWhetstone)).zone).toBe("field");
    }
  });
