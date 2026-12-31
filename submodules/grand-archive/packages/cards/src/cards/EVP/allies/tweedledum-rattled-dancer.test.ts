import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { describe, expect, it } from "vitest";

import { proveClassBonusStealth } from "../../../testing/class-bonus-stealth.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import {
  advanceToMain,
  advanceToPhase,
  answerDecision,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, resumeScenario } from "../../../testing/card-scenario.ts";
import { tariffRing } from "../../P26/items/tariff-ring.ts";
import { commandTheHunt } from "../../DOA/actions/command-the-hunt.ts";
import { piquantShieldbearer } from "../../RDO/allies/piquant-shieldbearer.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { tweedledumRattledDancer } from "./tweedledum-rattled-dancer.ts";

/** @covers UmZpK4rt2M-a1 */
describe("Tweedledum, Rattled Dancer — Class Bonus Stealth", () => {
  proveClassBonusStealth(tweedledumRattledDancer);
});

/** @covers UmZpK4rt2M-a2 */
describe("Tweedledum, Rattled Dancer — delegated defender", () => {
  for (const taunt of [false, true]) {
    it(`only delegates legal defenders under Command the Hunt, Taunt=${taunt}`, () => {
      const { game, p, q, pay } = cardScenario(commandTheHunt, {
        reserve: 2,
        zones: { field: [tweedledumRattledDancer], hand: [commandTheHunt] },
        opponent: { field: taunt ? [giantTortoise, piquantShieldbearer] : [giantTortoise] },
      });
      p.activate(commandTheHunt, { reservePayment: pay(2) });
      passEffectsStack(game);
      const required = taunt ? q.card(piquantShieldbearer).objectId : q.zone("field")[0]!.objectId;
      p.execute({
        move: "declare-attack",
        attackerId: p.card(tweedledumRattledDancer).objectId,
        targetIds: [],
        delegatePlayerId: q.id,
      });
      expect(game.state.decision).toMatchObject({
        kind: "choose-delegated-defender",
        candidateIds: [required],
      });
      const restored = resumeScenario(game);
      const before = restored.game.state;
      expect(() =>
        answerDecision(restored.game, "choose-delegated-defender", q.card(giantTortoise).objectId),
      ).toThrow();
      expect(restored.game.state).toEqual(before);
      answerDecision(restored.game, "choose-delegated-defender", required);
      expect(restored.game.state.combat?.targetIds).toEqual([required]);
    });
  }

  it("counts a declined Tariff Ring payment as the required attempt after delegation", () => {
    const { game, p, q, pay } = cardScenario(commandTheHunt, {
      phase: "materialize",
      reserve: 4,
      zones: {
        field: [tweedledumRattledDancer],
        hand: [commandTheHunt],
        "main-deck": [woodlandSquirrels],
      },
      opponent: { field: [tariffRing] },
    });
    advanceToPhase(game, p.id, "recollection");
    p.pass();
    q.activateAbility(q.card(tariffRing), "xnrw8qq1uw-a1");
    passEffectsStack(game);
    advanceToMain(game, p.id);
    p.activate(commandTheHunt, { reservePayment: pay(2) });
    passEffectsStack(game);
    const attackerId = p.card(tweedledumRattledDancer).objectId;
    const targetId = q.zone("field")[0]!.objectId;
    const hand = p.zone("hand");
    p.execute({ move: "declare-attack", attackerId, targetIds: [], delegatePlayerId: q.id });
    answerDecision(game, "choose-delegated-defender", targetId);
    expect(game.state.turn.attackAttempts).toEqual([]);
    const restored = resumeScenario(game);
    answerDecision(restored.game, "pay-delegated-attack", "decline");
    expect(restored.game.state.combat).toBeNull();
    expect(restored.p.zone("hand")).toEqual(hand);
    expect(restored.game.state.objects[attackerId]!.states.has("rested")).toBe(false);
    expect(restored.game.state.turn.attackAttempts).toEqual([
      { attackerId, targetIds: [targetId], declared: false },
    ]);
    restored.p.pass();
    restored.q.pass();
    expect(restored.game.state.turn.phase).toBe("end");
  });

  it("requires an opponent selection and lets that opponent choose its defending unit", () => {
    const champion = createClassBonusTestChampion(
      tweedledumRattledDancer,
      false,
      "activation-discount",
    );
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: { champion, zones: { field: [tweedledumRattledDancer] } },
      playerTwo: { champion, zones: { field: [giantTortoise, woodlandSquirrels] } },
    });
    const player = game.player("player-one");
    const opponent = game.player("player-two");
    const source = player.card(tweedledumRattledDancer);
    const before = game.state;
    expect(() => player.declareAttack(source, opponent.card(champion))).toThrow();
    expect(game.state).toEqual(before);
    player.execute({
      move: "declare-attack",
      attackerId: source.objectId,
      targetIds: [],
      delegatePlayerId: opponent.id,
    });
    expect(game.state.decision).toMatchObject({
      kind: "choose-delegated-defender",
      playerId: opponent.id,
    });
    const chosen = opponent.card(giantTortoise);
    const decision = game.state.decision;
    if (decision?.kind !== "choose-delegated-defender") {
      throw new Error("Expected delegated defender choice");
    }
    expect(() =>
      player.execute({
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: chosen.objectId,
      }),
    ).toThrow();
    answerDecision(game, "choose-delegated-defender", chosen.objectId);
    expect(game.state.combat?.targetIds).toEqual([chosen.objectId]);
    expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
  });
});
