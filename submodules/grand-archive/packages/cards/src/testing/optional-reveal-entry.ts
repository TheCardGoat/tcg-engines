import { expect, it } from "vitest";
import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { spiritOfWind } from "../cards/DOA/champions/spirit-of-wind.ts";
import { spiritOfFire } from "../cards/DOA/champions/spirit-of-fire.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { grantTestChampionLevel } from "./class-bonus-test-champion.ts";
import { grandArchiveTestFace } from "./class-bonus-test-champion.ts";
import { reduceToAsh } from "../cards/P24/actions/reduce-to-ash.ts";
import { fireball } from "../cards/DOA/actions/fireball.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";
import { destroyEntrySource, resolveEntryTop, restoreImbuedEntry } from "./imbued-entry.ts";

/** Shared public-action scenarios for the printed two-card hand/memory reveal family. */
export function proveOptionalRevealEntry(spec: {
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;
  printedCost: number;
  reward: "draw" | "enlighten";
}) {
  const { card, printedCost, reward } = spec;
  const item = grandArchiveTestFace(card).typeLine.types.includes("ITEM");
  const removal = item ? reduceToAsh : fireball;
  function fixture(handCount: number, memoryCount: number, deckSize = 3) {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion: spiritOfWind,
        zones: {
          hand: [
            card,
            ...Array.from({ length: handCount }, () => card),
            ...Array.from({ length: printedCost + 1 }, () => woodlandSquirrels),
          ],
          memory: Array.from({ length: memoryCount }, () => card),
          graveyard: [card],
          "main-deck": Array.from({ length: deckSize }, () => woodlandSquirrels),
        },
      },
      playerTwo: {
        champion: grantTestChampionLevel(spiritOfFire, 2),
        zones: {
          hand: [card, removal, ...Array.from({ length: item ? 3 : 4 }, () => woodlandSquirrels)],
          memory: [card],
          "main-deck": [woodlandSquirrels],
        },
      },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const source = p.cards(card, { zone: "hand" })[0]!;
    p.activate(source, {
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, printedCost)
        .map((ref) => ({ kind: "card", cardId: ref.objectId })),
    });
    const eligible = [...p.cards(card, { zone: "hand" }), ...p.cards(card, { zone: "memory" })];
    resolveEntryTop(game);
    expect(game.state.objects[source.objectId]?.zone).toBe("field");
    expect(game.state.stack).toHaveLength(1);
    return { game, p, q, source, eligible };
  }
  function baseline(game: GrandArchiveTestEngine) {
    const p = game.player("player-one");
    return {
      hand: p.zone("hand"),
      memory: p.zone("memory"),
      deck: p.zone("main-deck"),
      events: game.state.eventHistory.length,
    };
  }
  function assertOutcome(
    game: GrandArchiveTestEngine,
    before: ReturnType<typeof baseline>,
    accepted: boolean,
    selected: readonly string[] = [],
  ) {
    const p = game.player("player-one"),
      champion = p.card(spiritOfWind, { zone: "field" });
    const draws = accepted && reward === "draw" ? 1 : 0;
    expect(p.zone("hand")).toEqual([...before.hand, ...before.deck.slice(0, draws)]);
    expect(
      p
        .zone("memory")
        .map((ref) => ref.objectId)
        .sort(),
    ).toEqual(before.memory.map((ref) => ref.objectId).sort());
    expect(p.zone("main-deck")).toEqual(before.deck.slice(draws));
    expect(game.state.objects[champion.objectId]!.counters.enlighten ?? 0).toBe(
      accepted && reward === "enlighten" ? 1 : 0,
    );
    const reveals = game.state.eventHistory
      .slice(before.events)
      .filter((event) => event.type === "card-revealed");
    expect(reveals.map((event) => event.objectId).sort()).toEqual([...selected].sort());
    for (const ref of [...before.hand, ...before.memory])
      expect(game.state.objects[ref.objectId]?.facing).toBe("face-down");
    const opponent = game
      .view(game.player("player-two").id)
      .players.find((player) => player.id === p.id)!;
    for (const zone of [opponent.zones.hand, opponent.zones.memory]) {
      expect(zone.visibility).toBe("hidden");
      if (zone.visibility === "hidden") expect(zone.revealedObjects).toEqual([]);
    }
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.decision).toBeNull();
  }
  for (const [hand, memory] of [
    [2, 0],
    [1, 1],
    [0, 2],
  ] as const) {
    for (const departed of [false, true])
      it(`reveals exactly two from hand=${hand}, memory=${memory}, departed=${departed}`, () => {
        const { game, source, eligible } = fixture(hand + 1, memory);
        const chosen = [
          ...eligible
            .filter((ref) => game.state.objects[ref.objectId]?.zone === "hand")
            .slice(0, hand),
          ...eligible
            .filter((ref) => game.state.objects[ref.objectId]?.zone === "memory")
            .slice(0, memory),
        ];
        if (departed) destroyEntrySource(game, source.objectId, removal);
        const before = baseline(game);
        passEffectsStack(game);
        expect(game.state.decision?.kind).toBe("resolve-optional-effect");
        answerDecision(game, "resolve-optional-effect", true);
        expect(game.state.decision?.kind).toBe("resolve-effect-choice");
        expect(game.player("player-one").zone("main-deck")).toEqual(before.deck);
        for (const branch of [game, restoreImbuedEntry(game)]) {
          answerDecision(
            branch,
            "resolve-effect-choice",
            chosen.map((ref) => ref.objectId),
          );
          passEffectsStack(branch);
          assertOutcome(
            branch,
            before,
            true,
            chosen.map((ref) => ref.objectId),
          );
        }
      });
    it(`accepts the sole eligible pair without another choice: hand=${hand}, memory=${memory}`, () => {
      const { game, eligible } = fixture(hand, memory);
      const before = baseline(game);
      passEffectsStack(game);
      for (const branch of [game, restoreImbuedEntry(game)]) {
        answerDecision(branch, "resolve-optional-effect", true);
        passEffectsStack(branch);
        assertOutcome(
          branch,
          before,
          true,
          eligible.map((ref) => ref.objectId),
        );
      }
    });
    it(`can decline without revealing or earning the reward: hand=${hand}, memory=${memory}`, () => {
      const { game } = fixture(hand, memory);
      const before = baseline(game);
      passEffectsStack(game);
      for (const branch of [game, restoreImbuedEntry(game)]) {
        answerDecision(branch, "resolve-optional-effect", false);
        passEffectsStack(branch);
        assertOutcome(branch, before, false);
      }
    });
  }
  for (const [hand, memory] of [
    [0, 0],
    [1, 0],
    [0, 1],
  ] as const)
    it(`cannot partially reveal: hand=${hand}, memory=${memory}`, () => {
      const { game } = fixture(hand, memory);
      const before = baseline(game);
      passEffectsStack(game);
      assertOutcome(game, before, false);
    });
  it("rejects wrong-zone, wrong-subtype, foreign, duplicate, incomplete, excessive and wrong-player selections atomically", () => {
    const { game, p, q, source, eligible } = fixture(2, 1);
    const before = baseline(game);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", true);
    const decision = game.state.decision;
    if (decision?.kind !== "resolve-effect-choice") throw new Error("Expected reveal selection");
    const ids = eligible.map((ref) => ref.objectId);
    for (const bad of [
      source.objectId,
      p.card(card, { zone: "graveyard" }).objectId,
      p.card(woodlandSquirrels, { zone: "hand" }).objectId,
      q.card(card, { zone: "hand" }).objectId,
      q.card(card, { zone: "memory" }).objectId,
      ids[0]!,
    ]) {
      const snapshot = game.state;
      expect(
        p.tryExecute({
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer: [ids[0]!, bad],
        }).ok,
      ).toBe(false);
      expect(game.state).toBe(snapshot);
    }
    for (const answer of [[], ids.slice(0, 1), ids]) {
      const snapshot = game.state;
      expect(
        p.tryExecute({
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer,
        }).ok,
      ).toBe(false);
      expect(game.state).toBe(snapshot);
    }
    const snapshot = game.state;
    expect(
      q.tryExecute({
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: ids.slice(0, 2),
      }).ok,
    ).toBe(false);
    expect(game.state).toBe(snapshot);
    answerDecision(game, "resolve-effect-choice", ids.slice(0, 2));
    passEffectsStack(game);
    assertOutcome(game, before, true, ids.slice(0, 2));
  });
  for (const accept of [false, true])
    it(`only a successful draw reward loses to an empty deck: accepted=${accept}`, () => {
      const { game } = fixture(1, 1, 0);
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", accept);
      expect(game.state.decision).toBeNull();
      passEffectsStack(game);
      expect(game.state.players[game.player("player-one").id]?.lost).toBe(
        accept && reward === "draw",
      );
    });
}
