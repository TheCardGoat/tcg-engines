import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { demonsBargain } from "./demons-bargain.ts";
import { it, expect } from "vitest";

/** @covers nRtmc2wmBI-a2 */
for (const draw of [true, false])
  it(`the targeted ally's controller can have us draw two instead of giving control, draw=${draw}`, () => {
    const { game, p, q, object, pay, activateFor } = cardScenario(demonsBargain, {
      reserve: 3,
      zones: { field: [giantTortoise], hand: [demonsBargain], "main-deck": copies(6) },
      opponent: { field: [giantTortoise], "main-deck": copies(6) },
    });
    const ally = q.card(giantTortoise),
      deck = p.zone("main-deck"),
      theirs = q.zone("main-deck");
    for (const bad of [p.card(giantTortoise), q.zone("field")[0]!])
      expect(() =>
        p.activate(demonsBargain, {
          targets: { "target-1": [bad.objectId] },
          reservePayment: pay(2),
        }),
      ).toThrow();
    activateFor(demonsBargain, 2, { targets: { "target-1": [ally.objectId] } });
    passEffectsStack(game);
    expect(currentDecision(game)).toMatchObject({
      kind: "resolve-optional-effect",
      playerId: q.id,
    });
    answerDecision(game, "resolve-optional-effect", draw);
    passEffectsStack(game);
    expect(object(ally).controllerId).toBe(draw ? q.id : p.id);
    expect(p.zone("main-deck")).toEqual(deck.slice(draw ? 2 : 0));
    expect(q.zone("main-deck")).toEqual(theirs);
    for (const card of deck.slice(0, 2))
      expect(object(card).zone).toBe(draw ? "hand" : "main-deck");
    advanceToMain(game, q.id);
    expect(object(ally).controllerId).toBe(draw ? q.id : p.id);
  });
