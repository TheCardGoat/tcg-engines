import { curseScenario } from "../../../testing/curse-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { purification } from "./purification.ts";
import { it, expect } from "vitest";

/** @covers k8ao8bki6f-a1 */
for (const n of [0, 1, 2])
  it(`recovers up front and once per chosen Curse from this lineage, discarded=${n}`, () => {
    const { game, p, object, pay, hero, ownCurses, enemyCurses } = curseScenario(purification, {
      friendly: 3,
      hostile: 1,
      reserve: 7,
      zones: { hand: [purification, nascentBlast, nascentBlast] },
    });
    for (const card of p.cards(nascentBlast)) {
      p.activate(card, { targets: { "target-1": [hero.objectId] }, reservePayment: pay(3) });
      passEffectsStack(game);
    }
    expect(object(hero).damage).toBe(6);
    p.activate(purification, { reservePayment: pay(1) });
    passEffectsStack(game);
    expect(object(hero).damage).toBe(4);
    const ids = ownCurses.map((c) => c.objectId),
      before = game.state;
    for (const invalid of [ids, [ids[0], ids[0]], [enemyCurses[0]!.objectId]]) {
      expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
      expect(game.state).toEqual(before);
    }
    answerDecision(game, "resolve-effect-choice", ids.slice(0, n));
    passEffectsStack(game);
    expect(object(hero).damage).toBe(4 - 2 * n);
    for (const [index, curse] of ownCurses.entries())
      expect(object(curse).zone).toBe(index < n ? "graveyard" : "inner-lineage");
    expect(object(enemyCurses[0]!).zone).toBe("inner-lineage");
  });
