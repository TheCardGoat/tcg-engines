import { cardistryScenario } from "../../../testing/cardistry-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { threeOfHearts } from "./three-of-hearts.ts";
import { it, expect } from "vitest";

/** @covers 1db8hz4prm-a1 */
for (const discardDrawn of [true, false])
  it(`draws before choosing a discard, discard drawn=${discardDrawn}`, () => {
    const { p, q, activate, used, game } = cardistryScenario(threeOfHearts, "1db8hz4prm-a1", 3);
    const hand = p.zone("hand"),
      deck = p.zone("main-deck"),
      chosen = discardDrawn ? deck[0]! : hand[0]!;
    activate();
    expect(p.zone("main-deck")).toEqual(deck.slice(1));
    expect(p.zone("hand")).toContainEqual(deck[0]);
    expect(() =>
      answerDecision(game, "resolve-effect-choice", [q.zone("main-deck")[0]!.objectId]),
    ).toThrow();
    answerDecision(game, "resolve-effect-choice", [chosen.objectId]);
    passEffectsStack(game);
    expect(p.zone("graveyard")).toEqual([chosen]);
    expect(p.zone("hand")).toHaveLength(hand.length - 1);
    used();
  });
