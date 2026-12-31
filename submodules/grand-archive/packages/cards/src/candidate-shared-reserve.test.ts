import { describe, it, expect } from "vitest";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import {
  GrandArchiveTestEngine,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/testing";
import {
  previewGrandArchiveCardActivation,
  previewGrandArchiveEffectActivation,
} from "@tcg/grand-archive-engine/simulator";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import { lineageTestChampion } from "./testing/champion-lineage.ts";
import { requireSingleFace } from "./testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "./testing/decisions.ts";
import { pantheonBarrier } from "./cards/PP1/tokens/pantheon-barrier.ts";
import { woodlandSquirrels } from "./cards/DOA/allies/woodland-squirrels.ts";
import { greaterBoonOfFaust, lesserBoonOfFaust, azraelsSacrifice } from "./testing/review-set.ts";

function fixture(draw = 4) {
  const base = lineageTestChampion("Shared reserve", 0);
  const champion: GrandArchiveCard<GrandArchiveAbilityDefinition> = {
    ...base,
    layout: {
      kind: "single-faced",
      face: {
        ...requireSingleFace(base),
        elements: ["EXIA"],
        abilities: [
          {
            id: "shared-reserve-a1",
            kind: "activated",
            activation: "ability",
            text: "Supply all four players with allies and payment cards.",
            cost: { kind: "pay-reserve", amount: 0 },
            effect: {
              kind: "sequence",
              effects: [
                { kind: "draw", player: "each-player", amount: draw },
                {
                  kind: "for-each-player",
                  players: "each-player",
                  bindEachAs: "seat",
                  effect: {
                    kind: "generate",
                    player: { binding: "seat" },
                    card: woodlandSquirrels.canonicalId,
                    amount: 2,
                    destination: { zone: "field" },
                  },
                },
                {
                  kind: "generate",
                  player: "controller",
                  card: azraelsSacrifice.canonicalId,
                  destination: { zone: "hand" },
                },
              ],
            },
          },
          ...([false, true] as const).map(
            (free, index): GrandArchiveAbilityDefinition => ({
              id: index === 0 ? "shared-reserve-a2" : "shared-reserve-a3",
              kind: "activated",
              activation: "ability",
              text: "Activate the spell from hand at a modified cost.",
              cost: { kind: "pay-reserve", amount: 0 },
              effect: {
                kind: "activate-card",
                subject: {
                  kind: "each",
                  collection: {
                    player: "controller",
                    zones: ["hand"],
                    filter: { kind: "name", value: "Azrael's Sacrifice" },
                  },
                },
                payCosts: true,
                ...(free ? { waiveReserveCost: true as const } : {}),
                costModifiers: [{ operation: "subtract", amount: 1 }],
              },
            }),
          ),
        ],
      },
    },
  };
  const setup = (id: string): GrandArchivePantheonPlayerSetup => ({
    id,
    name: id,
    startingChampionDefinitionId: champion.canonicalId,
    mainDeck: [{ definitionId: woodlandSquirrels.canonicalId, count: 35 }],
    materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
    pantheon: {
      lesserBoonDefinitionId: lesserBoonOfFaust.canonicalId,
      greaterBoonDefinitionId: greaterBoonOfFaust.canonicalId,
      barrierDefinitionId: pantheonBarrier.canonicalId,
    },
  });
  const game = GrandArchiveTestEngine.start(
    [
      azraelsSacrifice,
      champion,
      lesserBoonOfFaust,
      greaterBoonOfFaust,
      pantheonBarrier,
      woodlandSquirrels,
    ],
    {
      mode: "pantheon",
      firstPlayerId: "p1",
      randomSeed: 16,
      players: [setup("p1"), setup("p2"), setup("p3"), setup("p4")],
    },
    { validateDeckConstruction: false, skipPregameForTests: true },
  );
  const p = game.player("p1"),
    q = game.player("p2"),
    r = game.player("p3"),
    s = game.player("p4");
  advanceToMain(game, p.id);
  p.activateAbility(champion, "shared-reserve-a1");
  passEffectsStack(game);
  const cardId = p.card(azraelsSacrifice, { zone: "hand" }).objectId;
  const command = {
    move: "activate-card" as const,
    cardId,
    targets: { "target-players": [s.id, q.id] },
  };
  const allies = (player: typeof p) =>
    player.cards(woodlandSquirrels, { zone: "field" }).map((c) => c.objectId);
  const pay = (player: typeof p, n: number) =>
    player
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, n)
      .map((c) => c.objectId);
  return { game, p, q, r, s, allies, pay, command, cardId, champion };
}

describe("Azrael’s Sacrifice — Card Activation 1.8.3", () => {
  it("announces targets before asking each opponent and charges the controller last", () => {
    const { game, p, q, r, s, allies, pay, command, cardId } = fixture();
    const before = game.state.zones;
    const result = previewGrandArchiveCardActivation(game.program, game.state, {
      command,
      playerId: p.id,
      expectedStateVersion: game.state.stateVersion,
    });
    expect(result.status).toBe("ready");
    p.execute(command);
    const qCards = pay(q, 1),
      sCards = pay(s, 2),
      pCards = pay(p, 1);
    expect(game.state.decision).toMatchObject({
      kind: "share-reserve",
      playerId: q.id,
      remaining: 4,
    });
    expect(q.view().decision).toMatchObject({
      cardName: "Azrael's Sacrifice",
      targetIds: [s.id, q.id],
      remaining: 4,
    });
    expect(p.tryExecute({ move: "pass" }).ok).toBe(false);
    answerDecision(game, "share-reserve", qCards);
    expect(game.state.decision).toMatchObject({ playerId: r.id, remaining: 3 });
    expect(game.state.zones).toEqual(before);
    expect(JSON.stringify(r.view().decision)).not.toContain(qCards[0]!);
    expect(r.view().decision).not.toHaveProperty("continuation");
    const snapshot = JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state)));
    const resumed = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(game.program, snapshot),
    );
    for (const g of [game, resumed]) {
      answerDecision(g, "share-reserve", []);
      expect(g.state.decision).toMatchObject({ playerId: s.id, remaining: 3 });
      answerDecision(g, "share-reserve", sCards);
      expect(g.state.decision).toMatchObject({ playerId: p.id, remaining: 1 });
      answerDecision(g, "share-reserve", pCards);
      expect(g.state.stack).toHaveLength(1);
      expect(g.state.objects[cardId]).toMatchObject({ zone: "effects-stack" });
      for (const [seat, ids] of [
        [q, qCards],
        [r, []],
        [s, sCards],
        [p, pCards],
      ] as const) {
        expect(g.state.zones[seat.id].memory).toEqual(ids);
      }
    }
    expect(serializeGrandArchiveMatchSnapshot(game.state)).toEqual(
      serializeGrandArchiveMatchSnapshot(resumed.state),
    );
    passEffectsStack(game);
    const [first, second] = [allies(q)[0]!, allies(s)[1]!];
    expect(game.state.decision?.playerId).toBe(q.id);
    answerDecision(game, "resolve-effect-choice", [first]);
    expect(game.state.objects[first]?.zone).toBe("field");
    expect(game.state.decision?.playerId).toBe(s.id);
    answerDecision(game, "resolve-effect-choice", [second]);
    passEffectsStack(game);
    expect(allies(p)).toHaveLength(2);
    expect(allies(q)).toHaveLength(1);
    expect(allies(r)).toHaveLength(2);
    expect(allies(s)).toHaveLength(1);
    expect(game.state.stack).toEqual([]);
  });

  it("can finish before the controller if one opponent pays everything, including with no targets", () => {
    const { game, p, q, r, s, command, pay, allies } = fixture();
    p.execute({ ...command, targets: { "target-players": [] } });
    const paid = pay(q, 4);
    answerDecision(game, "share-reserve", paid);
    expect(game.state.decision).toBeNull();
    expect(game.state.zones[q.id].memory).toEqual(paid);
    passEffectsStack(game);
    for (const seat of [p, q, r, s]) expect(allies(seat)).toHaveLength(2);
  });

  it("reverses an unaffordable activation after partial help without disclosing or consuming any cards", () => {
    const { game, p, q, r, s, command, pay, cardId } = fixture(1);
    const before = game.state;
    expect(pay(p, 4).length).toBeLessThan(3);
    p.execute(command);
    const offered = pay(q, 1);
    expect(
      q
        .legalCommands()
        .some(
          (candidate) =>
            candidate.command.move === "answer-decision" &&
            Array.isArray(candidate.command.answer) &&
            candidate.command.answer[0] === offered[0],
        ),
    ).toBe(true);
    answerDecision(game, "share-reserve", offered);
    answerDecision(game, "share-reserve", []);
    if (game.state.decision?.playerId === s.id) answerDecision(game, "share-reserve", []);
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toEqual(before.stack);
    expect(game.state.zones).toEqual(before.zones);
    expect(game.state.objects).toEqual(before.objects);
    expect(game.state.opportunity).toEqual(before.opportunity);
    expect(game.state.random).toEqual(before.random);
    expect(game.state.objects[cardId]?.zone).toBe("hand");
    expect(
      game.state.eventHistory
        .slice(before.eventHistory.length)
        .every((e) => e.type === "decision-created" || e.type === "decision-cleared"),
    ).toBe(true);
  });

  it("keeps all declarations in player order and requires the controller to cover exactly the shortfall", () => {
    const { game, p, q, r, s, command, pay, cardId } = fixture();
    expect(
      p.legalCommands().some(({ command: c }) => c.move === "activate-card" && c.cardId === cardId),
    ).toBe(true);
    expect(
      p.tryExecute({
        ...command,
        reservePayment: pay(p, 4).map((cardId) => ({ kind: "card" as const, cardId })),
      }).ok,
    ).toBe(false);
    p.execute({ ...command, targets: { "target-players": [p.id] } });
    for (const seat of [q, r, s]) {
      expect(game.state.decision?.playerId).toBe(seat.id);
      answerDecision(game, "share-reserve", []);
    }
    const before = game.state;
    const decision = before.decision!;
    expect(
      p.tryExecute({
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: [],
      }).ok,
    ).toBe(false);
    expect(game.state).toEqual(before);
    answerDecision(game, "share-reserve", pay(p, 4));
    expect(p.zone("memory")).toHaveLength(4);
    passEffectsStack(game);
    expect(game.state.decision?.playerId).toBe(p.id);
    answerDecision(game, "resolve-effect-choice", [
      p.cards(woodlandSquirrels, { zone: "field" })[0]!.objectId,
    ]);
    passEffectsStack(game);
    expect(p.cards(woodlandSquirrels, { zone: "field" })).toHaveLength(1);
  });

  for (const [abilityId, reducedCost] of [
    ["shared-reserve-a2", 3],
    ["shared-reserve-a3", 0],
  ] as const) {
    it(`prices effect-granted activation after all modifiers (${reducedCost} reserve)`, () => {
      const { game, p, q, champion, pay, cardId } = fixture();
      p.activateAbility(champion, abilityId);
      passEffectsStack(game);
      const announcement = game.state.decision;
      if (announcement?.kind !== "announce-effect-activation")
        throw new Error("Missing activation decision");
      const preview = previewGrandArchiveEffectActivation(game.program, game.state, {
        playerId: p.id,
        decisionId: announcement.id,
        expectedStateVersion: game.state.stateVersion,
        draft: { targets: { "target-players": [] } },
        activate: true,
      });
      if (preview.status !== "ready") throw new Error(JSON.stringify(preview));
      p.execute(preview.command);
      if (reducedCost) {
        expect(game.state.decision).toMatchObject({
          kind: "share-reserve",
          playerId: q.id,
          remaining: reducedCost,
        });
        answerDecision(game, "share-reserve", pay(q, reducedCost));
      } else expect(game.state.decision).toBeNull();
      expect(q.zone("memory")).toHaveLength(reducedCost);
      expect(game.state.resolution).toBeNull();
      passEffectsStack(game);
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.objects[cardId]?.zone).not.toBe("hand");
    });
  }

  it("skips a departed payer without showing earlier offers in a restored game", () => {
    const { game, p, q, r, s, command, pay, cardId } = fixture();
    p.execute(command);
    const contributed = pay(q, 1);
    answerDecision(game, "share-reserve", contributed);
    expect(game.state.decision?.playerId).toBe(r.id);
    r.execute({ move: "concede" });
    expect(game.state.decision).toMatchObject({
      kind: "share-reserve",
      playerId: s.id,
      remaining: 3,
    });
    expect(JSON.stringify(s.view().decision)).not.toContain(contributed[0]!);
    const resumed = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    const finalPayment = pay(p, 3);
    for (const match of [game, resumed]) {
      answerDecision(match, "share-reserve", []);
      answerDecision(match, "share-reserve", finalPayment);
      expect(match.state.decision).toBeNull();
      expect(match.state.zones[q.id].memory).toEqual(contributed);
      expect(match.state.objects[cardId]?.zone).toBe("effects-stack");
    }
  });
  it("withdraws a departed player's offer before collecting the rest of the cost", () => {
    const { game, p, q, r, s, command, pay, cardId } = fixture();
    p.execute({ ...command, targets: { "target-players": [s.id] } });
    answerDecision(game, "share-reserve", pay(q, 1));
    expect(game.state.decision).toMatchObject({ playerId: r.id, remaining: 3 });
    const old = game.state.decision!;
    q.execute({ move: "concede" });
    expect(game.state.decision).toMatchObject({
      kind: "share-reserve",
      playerId: r.id,
      remaining: 4,
    });
    expect(
      r.tryExecute({
        move: "answer-decision",
        decisionId: old.id,
        stateVersion: old.stateVersion,
        answer: [],
      }).ok,
    ).toBe(false);
    const contribution = pay(r, 4);
    answerDecision(game, "share-reserve", contribution);
    expect(game.state.zones[r.id].memory).toEqual(contribution);
    expect(game.state.objects[cardId]?.zone).toBe("effects-stack");
  });
  it("cancels the unpaid activation when the controller leaves", () => {
    const { game, p, q, command, pay } = fixture();
    p.execute(command);
    const offer = pay(q, 1);
    answerDecision(game, "share-reserve", offer);
    p.execute({ move: "concede" });
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.zones[q.id].memory).toEqual([]);
    expect(pay(q, 1)).toEqual(offer);
  });
  it("rejects a snapshot that injects a payment, changes a target or exposes a third player's hand", () => {
    const { game, p, q, r, s, command, pay } = fixture();
    p.execute(command);
    answerDecision(game, "share-reserve", pay(q, 1));
    const snapshot = serializeGrandArchiveMatchSnapshot(game.state);
    const pending = snapshot.decision;
    if (pending?.kind !== "share-reserve") throw new Error("Missing shared payment");
    for (const tampered of [
      { ...pending, candidateIds: pay(s, 1) },
      { ...pending, remaining: 1 },
      { ...pending, targetIds: [r.id] },
      {
        ...pending,
        continuation: {
          ...pending.continuation,
          offers: [{ playerId: q.id, sourceIds: pay(s, 1) }],
        },
      },
      {
        ...pending,
        continuation: {
          ...pending.continuation,
          command: { ...command, sharedReserve: [{ playerId: p.id, sourceIds: pay(q, 4) }] },
        },
      },
    ]) {
      expect(() =>
        restoreGrandArchiveMatchSnapshot(game.program, { ...snapshot, decision: tampered }),
      ).toThrow();
    }
  });

  it("completes the surrounding effect without charging anyone when discounted payment fails", () => {
    const { game, p, q, champion, cardId } = fixture(1);
    p.activateAbility(champion, "shared-reserve-a2");
    passEffectsStack(game);
    answerDecision(game, "announce-effect-activation", { targets: { "target-players": [] } });
    expect(game.state.decision?.playerId).toBe(q.id);
    for (let i = 0; i < 3 && game.state.decision?.kind === "share-reserve"; i++) {
      answerDecision(game, "share-reserve", []);
    }
    expect(game.state.decision).toBeNull();
    expect(game.state.resolution).toBeNull();
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.objects[cardId]?.zone).toBe("hand");
    for (const player of game.state.turnOrder)
      expect(game.state.zones[player].memory).toHaveLength(0);
  });

  it("rejects a wrong payer, foreign cards, duplicates and overpayment without changing the pending decision", () => {
    const { game, p, q, r, command, cardId, pay } = fixture(5);
    p.execute(command);
    const pending = game.state;
    const decision = pending.decision!;
    const one = pay(q, 1)[0]!;
    for (const [actor, ids] of [
      [r, [one]],
      [q, [cardId]],
      [q, pay(r, 1)],
      [q, [one, one]],
      [q, pay(q, 5)],
    ] as const) {
      expect(
        actor.tryExecute({
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer: ids,
        }).ok,
      ).toBe(false);
      expect(game.state).toEqual(pending);
    }
  });
});
