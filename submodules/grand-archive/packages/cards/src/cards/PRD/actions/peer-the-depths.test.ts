import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import {
  answerDecision,
  currentDecision,
  advanceToMain,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { peerTheDepths } from "./peer-the-depths.ts";
import { provePhaseRestrictedAction } from "../../../testing/phase-restricted-action.ts";

/** @covers 6JMwc6cpRm-a1 */
describe("peerTheDepths activation phase", () => {
  provePhaseRestrictedAction(peerTheDepths, "recollection", true, "opponent");
});

/** @covers 6JMwc6cpRm-a2 */
for (const expire of [false, true])
  it(`skips one enemy draw and grants the selected card only to that opponent until their next turn ends, expire=${expire}`, () => {
    const { game, p, q, object, pay } = cardScenario(peerTheDepths, {
      opponentChampion: lineageTestChampion("Other", 0),
      reserve: 3,
      firstPlayer: "playerTwo",
      zones: { hand: [peerTheDepths], "main-deck": copies(5) },
      opponent: {
        hand: [blitzMage, ...copies(5)],
        "main-deck": [...copies(2), blitzMage, ...copies(5)],
      },
    });
    advanceToPhase(game, p.id, "recollection");
    const deck = q.zone("main-deck"),
      chosen = deck[2]!,
      remaining = [deck[3]!, deck[1]!, deck[0]!];
    p.activate(peerTheDepths, { targets: { "target-opponent": [q.id] }, reservePayment: pay(2) });
    passEffectsStack(game);
    expect(currentDecision(game)).toMatchObject({ kind: "resolve-effect-choice", playerId: p.id });
    expect(() => answerDecision(game, "resolve-effect-choice", [deck[4]!.objectId])).toThrow();
    answerDecision(game, "resolve-effect-choice", [chosen.objectId]);
    expect(() => answerDecision(game, "resolve-effect-choice", [chosen.objectId])).toThrow();
    answerDecision(
      game,
      "resolve-effect-choice",
      remaining.map((c) => c.objectId),
    );
    passEffectsStack(game);
    const reordered = [...deck.slice(4), ...remaining];
    expect(q.zone("main-deck")).toEqual(reordered);
    expect(object(chosen).zone).toBe("banishment");
    advanceToMain(game, p.id);
    expect(() =>
      p.execute({ move: "activate-card", cardId: chosen.objectId, reservePayment: pay(3) }),
    ).toThrow();
    advanceToMain(game, q.id);
    expect(q.zone("main-deck")).toEqual(reordered);
    const payment = q
      .zone("hand")
      .slice(1, 4)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    const activate = (card: typeof chosen) => q.activate(card, { reservePayment: payment });
    expect(() => activate(q.card(blitzMage, { zone: "hand" }))).toThrow();
    if (expire) {
      advanceToMain(game, q.id, game.state.turn.number);
      expect(q.zone("main-deck")).toEqual(reordered.slice(1));
      expect(() => activate(chosen)).toThrow();
    } else {
      activate(chosen);
      passEffectsStack(game);
      expect(object(chosen).zone).toBe("field");
    }
  });
