import { describe, expect, it } from "vitest";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { proveSlimeCallingRemainder } from "../../../testing/optional-activation-remainder.ts";
import { provePhaseRestrictedAction } from "../../../testing/phase-restricted-action.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { babyBlueSlime } from "../../P24/allies/baby-blue-slime.ts";
import { babyGreenSlime } from "../../P24/allies/baby-green-slime.ts";
import { babyRedSlime } from "../../P24/allies/baby-red-slime.ts";
import { slimeCalling } from "./slime-calling.ts";

/** @covers dc8P58gmjR-a1 */
describe("slimeCalling activation phase", () => {
  provePhaseRestrictedAction(slimeCalling, "end", false, "none");
});

/** @covers dc8P58gmjR-a2 */
for (const branch of ["both", "first", "last", "none"]) {
  it(`discounts each Slime separately and bottoms the actual remainder, ${branch}`, () => {
    const { game, p, q, pay } = cardScenario(slimeCalling, {
      reserve: 4,
      zones: {
        hand: [slimeCalling],
        "main-deck": [babyBlueSlime, babyGreenSlime, giantTortoise, babyRedSlime, ...copies(3)],
      },
      opponent: { "main-deck": copies(3) },
    });
    for (let i = 0; i < 100; i++) {
      const wait = game.waitState();
      if (
        wait.kind === "opportunity" &&
        game.state.turn.playerId === q.id &&
        game.state.turn.phase === "end" &&
        wait.playerId === p.id
      )
        break;
      if (wait.kind === "opportunity") game.player(wait.playerId).pass();
      else if (wait.kind === "materialization-choice")
        game.player(wait.playerId).execute({ move: "skip-materialization" });
      else throw new Error("Cannot advance to the opponent's end phase");
    }
    const deck = p.zone("main-deck");
    p.activate(slimeCalling, { reservePayment: pay(2) });
    passEffectsStack(game);
    const before = game.state;
    for (const bad of [[2], [3], [0, 0], [0, 1, 2]]) {
      expect(() =>
        answerDecision(
          game,
          "resolve-effect-choice",
          bad.map((i) => deck[i]!.objectId),
        ),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    answerDecision(
      game,
      "resolve-effect-choice",
      branch === "none" ? [] : deck.slice(0, 2).map((c) => c.objectId),
    );
    let restored = resumeScenario(game);
    const picked =
      branch === "both" ? [0, 1] : branch === "first" ? [0] : branch === "last" ? [1] : [];
    if (branch !== "none")
      for (const index of [0, 1]) {
        answerDecision(restored.game, "resolve-optional-effect", true);
        expect(restored.game.state.decision).toMatchObject({
          kind: "announce-effect-activation",
          cardId: deck[index]!.objectId,
        });
        expect(() => answerDecision(restored.game, "announce-effect-activation", {})).toThrow();
        answerDecision(
          restored.game,
          "announce-effect-activation",
          picked.includes(index) ? { reservePayment: restored.pay(1) } : false,
        );
        restored = resumeScenario(restored.game);
      }
    const bottom = deck
      .slice(0, 3)
      .filter((_, i) => !picked.includes(i))
      .reverse();
    if (bottom.length > 1)
      answerDecision(
        restored.game,
        "resolve-effect-choice",
        bottom.map((c) => c.objectId),
      );
    expect(restored.p.zone("main-deck")).toEqual([...deck.slice(3), ...bottom]);
    expect(restored.p.zone("memory")).toHaveLength(2 + picked.length);
    for (const i of picked) expect(restored.object(deck[i]!).zone).toBe("effects-stack");
    passEffectsStack(restored.game);
    for (const i of picked) expect(restored.object(deck[i]!).zone).toBe("field");
    expect(restored.game.state.decision).toBeNull();
  });
}

describe("Slime Calling — class bonus and deck order", () => {
  proveSlimeCallingRemainder();
});
