import { previewGrandArchiveDelegatedAttackPayment } from "../../commands/attack-payment-preview.ts";
import { listGrandArchiveLegalCommands } from "../../commands/legal-commands.ts";
import { expect, it } from "vitest";
import {
  hailfinch,
  marchOn,
  spiritOfFire,
  tweedledumRattledDancer,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import type { GrandArchiveTestCardDefinition } from "../../testing/test-fixture.ts";
import { GrandArchiveTestEngine } from "../../testing/test-engine.ts";
import { GrandArchiveMatchRuntime } from "../game-flow/runtime.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../../snapshot/snapshot.ts";
import { projectGrandArchiveViewerState } from "../../projection/view.ts";

it.each(["p1", "p2"] as const)(
  "returns delegated Hailfinch payment to %s and persists payment/decline",
  (actor) => {
    for (const decline of [false, true]) {
      const attacking = {
        champion: spiritOfFire,
        zones: { field: [tweedledumRattledDancer], hand: [woodlandSquirrels, woodlandSquirrels] },
      };
      const defending = { champion: spiritOfFire, zones: { field: [hailfinch] } };
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: { id: "p1", ...(actor === "p1" ? attacking : defending) },
        playerTwo: { id: "p2", ...(actor === "p2" ? attacking : defending) },
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const attackerId = p.card(tweedledumRattledDancer).objectId;
      const targetId = q.card(hailfinch).objectId;
      const hand = p.zone("hand").map((card) => card.objectId);
      let runtime = new GrandArchiveMatchRuntime(game.program, game.state);
      const restore = () => {
        runtime = new GrandArchiveMatchRuntime(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(runtime.state))),
          ),
        );
      };
      const prepayment = {
        reservePayment: hand.map((cardId) => ({ kind: "card" as const, cardId })),
      };
      const original = runtime.state;
      expect(
        runtime.execute(
          {
            move: "declare-attack",
            attackerId,
            targetIds: [],
            delegatePlayerId: q.id,
            ...prepayment,
          },
          { playerId: p.id },
        ).ok,
      ).toBe(false);
      expect(runtime.state).toBe(original);
      expect(
        runtime.execute(
          { move: "declare-attack", attackerId, targetIds: [], delegatePlayerId: q.id },
          { playerId: p.id },
        ).ok,
      ).toBe(true);
      const saved = serializeGrandArchiveMatchSnapshot(runtime.state);
      const decision = saved.decision;
      if (decision?.kind !== "choose-delegated-defender")
        throw new Error("Missing defender choice");
      for (const invalid of [
        { ...decision, ...prepayment },
        { ...decision, candidateIds: [] },
        { ...decision, candidateIds: [targetId, targetId] },
        { ...decision, additionalTargetIds: [targetId] },
        { ...decision, attackingPlayerId: q.id },
      ]) {
        expect(() =>
          restoreGrandArchiveMatchSnapshot(game.program, { ...saved, decision: invalid }),
        ).toThrow();
      }
      restore();
      const defenderDecision = runtime.state.decision!;
      expect(
        runtime.execute(
          {
            move: "answer-decision",
            decisionId: defenderDecision.id,
            stateVersion: defenderDecision.stateVersion,
            answer: targetId,
          },
          { playerId: q.id },
        ).ok,
      ).toBe(true);
      expect(runtime.state.decision).toMatchObject({
        kind: "pay-delegated-attack",
        playerId: p.id,
        attackerId,
        targetIds: [targetId],
      });
      expect(runtime.state.combat).toBeNull();
      expect(runtime.state.objects[attackerId]!.states.has("rested")).toBe(false);
      expect(runtime.state.zones[p.id].hand).toEqual(hand);
      restore();
      const paymentDecision = runtime.state.decision!;
      const before = structuredClone(runtime.state);
      const options = listGrandArchiveLegalCommands(game.program, runtime.state, p.id).flatMap(
        ({ command }) => (command.move === "answer-decision" ? [command.answer] : []),
      );
      expect(options).toContainEqual(prepayment);
      expect(options).toContain("decline");
      const quote = (
        payment: Parameters<typeof previewGrandArchiveDelegatedAttackPayment>[2]["payment"],
      ) =>
        previewGrandArchiveDelegatedAttackPayment(game.program, runtime.state, {
          playerId: p.id,
          expectedStateVersion: runtime.state.stateVersion,
          payment,
        });
      expect(quote({})).toMatchObject({
        status: "incomplete",
        paymentSteps: [{ kind: "reserve-payment", amount: 2 }],
      });
      expect(
        quote({ reservePayment: hand.map((cardId) => ({ kind: "card", cardId })) }).status,
      ).toBe("ready");
      expect(
        previewGrandArchiveDelegatedAttackPayment(game.program, runtime.state, {
          playerId: q.id,
          expectedStateVersion: runtime.state.stateVersion,
          payment: {},
        }).status,
      ).toBe("unavailable");
      expect(
        previewGrandArchiveDelegatedAttackPayment(game.program, runtime.state, {
          playerId: p.id,
          expectedStateVersion: runtime.state.stateVersion + 1,
          payment: {},
        }).status,
      ).toBe("unavailable");
      expect(runtime.state).toEqual(before);

      const answer = {
        move: "answer-decision",
        decisionId: paymentDecision.id,
        stateVersion: paymentDecision.stateVersion,
        answer: { reservePayment: hand.map((cardId) => ({ kind: "card", cardId })) },
      } as const;
      expect(runtime.execute(answer, { playerId: q.id }).ok).toBe(false);
      expect(
        runtime.execute(
          { ...answer, stateVersion: paymentDecision.stateVersion + 1 },
          { playerId: p.id },
        ).ok,
      ).toBe(false);
      expect(runtime.execute({ ...answer, answer: {} }, { playerId: p.id }).ok).toBe(false);
      expect(
        runtime.execute(
          {
            ...answer,
            answer: {
              reservePayment: [
                { kind: "card", cardId: hand[0]! },
                { kind: "card", cardId: hand[0]! },
              ],
            },
          },
          { playerId: p.id },
        ).ok,
      ).toBe(false);
      expect(runtime.state).toEqual(before);
      const opponentDecision = projectGrandArchiveViewerState(
        game.program,
        runtime.state,
        q.id,
      ).decision;
      for (const cardId of hand) expect(JSON.stringify(opponentDecision)).not.toContain(cardId);
      expect(
        runtime.execute(decline ? { ...answer, answer: "decline" } : answer, { playerId: p.id }).ok,
      ).toBe(true);
      expect(runtime.state.decision).toBeNull();
      expect(runtime.state.zones[p.id].memory).toEqual(decline ? [] : hand);
      expect(runtime.state.objects[attackerId]!.states.has("rested")).toBe(!decline);
      if (decline) {
        expect(runtime.state.combat).toBeNull();
        expect(runtime.state.zones[p.id].hand).toEqual(hand);
      } else expect(runtime.state.combat).toMatchObject({ attackerId, targetIds: [targetId] });
      expect(runtime.execute(answer, { playerId: p.id }).ok).toBe(false);
    }
  },
);

it("ends a resolved Command declaration cleanly when its delegated attack tax is declined", () => {
  // Exercise the engine's Command continuation with a Chessman that delegates defense.
  if (tweedledumRattledDancer.layout.kind !== "single-faced") throw new Error("Missing delegate");
  const source = tweedledumRattledDancer.layout.face;
  const ally: GrandArchiveTestCardDefinition = {
    ...tweedledumRattledDancer,
    layout: {
      kind: "single-faced",
      face: { ...source, typeLine: { ...source.typeLine, subtypes: ["CHESSMAN"] } },
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      champion: spiritOfFire,
      zones: { field: [ally], hand: [marchOn, woodlandSquirrels] },
    },
    playerTwo: { champion: spiritOfFire, zones: { field: [hailfinch] } },
  });
  const p = game.player("player-one"),
    q = game.player("player-two");
  const attackerId = p.card(ally).objectId;
  const intentId = p.card(marchOn).objectId;
  const targetId = q.card(hailfinch).objectId;
  p.activate(marchOn, {
    attackAttackerId: attackerId,
    reservePayment: [{ kind: "card", cardId: p.card(woodlandSquirrels).objectId }],
  });
  p.pass();
  q.pass();
  expect(game.state.decision?.kind).toBe("declare-resolved-attack");
  p.executeLegal(({ command }) => command.move === "answer-decision");
  q.executeLegal(
    ({ command }) => command.move === "answer-decision" && command.answer === targetId,
  );
  expect(game.state.decision).toMatchObject({
    kind: "pay-delegated-attack",
    resolvedAttack: true,
    attackCardId: intentId,
  });
  const saved = serializeGrandArchiveMatchSnapshot(game.state);
  const decision = saved.decision;
  if (decision?.kind !== "pay-delegated-attack") throw new Error("Missing delegated payment");
  for (const invalid of [
    { ...decision, attackCardId: undefined },
    { ...decision, attackCardId: targetId },
    { ...decision, attackerId: targetId },
    { ...decision, playerId: q.id },
    { ...decision, targetIds: [] },
    { ...decision, targetIds: [targetId, targetId] },
  ]) {
    expect(() =>
      restoreGrandArchiveMatchSnapshot(game.program, { ...saved, decision: invalid }),
    ).toThrow();
  }
  const restored = GrandArchiveTestEngine.fromState(
    game.program,
    restoreGrandArchiveMatchSnapshot(game.program, JSON.parse(JSON.stringify(saved))),
  );
  restored
    .player(p.id)
    .executeLegal(
      ({ command }) => command.move === "answer-decision" && command.answer === "decline",
    );
  expect(restored.state.decision).toBeNull();
  expect(restored.state.objects[attackerId]!.states.has("rested")).toBe(true);
  expect(restored.state.zones[p.id].memory).toHaveLength(1);
  expect(restored.state.combat).toBeNull();
  expect(restored.state.objects[intentId]!.zone).toBe("graveyard");
  expect(restored.waitState()).toMatchObject({ kind: "opportunity", playerId: p.id });
});
