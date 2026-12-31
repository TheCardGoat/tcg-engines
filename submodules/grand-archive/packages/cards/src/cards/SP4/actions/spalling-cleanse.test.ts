import { sheenScenario } from "../../../testing/fractured-memories-fixture.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { spallingCleanse } from "./spalling-cleanse.ts";
import { it, expect } from "vitest";

/** @covers t3Yb097xpJ-a1 */
for (const sheen of [0, 5, 6, 7, 8])
  it(`adds two at six or below, otherwise recovers, sheen=${sheen}`, () => {
    const { game, p, object, hero, pay, count } = sheenScenario(sheen, {
      reserve: 5,
      zones: { hand: [spallingCleanse, nascentBlast] },
    });
    p.activate(nascentBlast, { targets: { "target-1": [hero.objectId] }, reservePayment: pay(3) });
    passEffectsStack(game);
    while (game.state.decision?.kind === "choose-replacement") {
      answerDecision(game, "choose-replacement", game.state.decision.candidateIds[0]);
      passEffectsStack(game);
    }
    const prior = object(hero).damage;
    expect(prior).toBeGreaterThan(0);
    p.activate(spallingCleanse, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(count()).toBe(sheen <= 6 ? sheen + 2 : sheen);
    expect(object(hero).damage).toBe(sheen <= 6 ? prior : 0);
  });
it("recovers three if the player has no mastery", () => {
  const { game, p, pay, object } = cardScenario(spallingCleanse, {
    reserve: 8,
    zones: { hand: [spallingCleanse, nascentBlast, nascentBlast] },
  });
  const hero = p.zone("field")[0]!;
  for (const blast of p.cards(nascentBlast)) {
    p.activate(blast, { targets: { "target-1": [hero.objectId] }, reservePayment: pay(3) });
    passEffectsStack(game);
  }
  expect(object(hero).damage).toBe(6);
  p.activate(spallingCleanse, { reservePayment: pay(2) });
  passEffectsStack(game);
  expect(object(hero).damage).toBe(3);
});
