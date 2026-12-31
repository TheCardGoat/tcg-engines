import { describe, expect, it } from "vitest";

import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { splashingSpearguard } from "./splashing-spearguard.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import {
  destroyEntrySource,
  imbuedEntryFixture,
  resolveEntryTop,
  restoreImbuedEntry,
} from "../../../testing/imbued-entry.ts";

/** @covers 4a87hk0bkh-a1 */
describe("Splashing Spearguard — Imbue keyword", () => {
  proveImbueKeyword({
    card: splashingSpearguard,
    cost: { kind: "reserve", amount: 3 },
    threshold: 3,
    requirement: "source-elements",
  });
});

/** Triggered Abilities 2.1, 4 and 5.1: On Enter still targets when the imbued condition will be false.
 * @covers 4a87hk0bkh-a2
 */
describe("Splashing Spearguard — imbued entry mill", () => {
  for (const payment of ["matching", "below-threshold", "unrevealed"] as const)
    for (const targetId of ["player-one", "player-two"])
      for (const deckSize of [0, 1, 3])
        it(`mills only the chosen player's top two on resolution: ${payment}, ${targetId}, deck=${deckSize}`, () => {
          const { game, source } = imbuedEntryFixture(splashingSpearguard, 3, payment, deckSize);
          const p = game.player("player-one"),
            q = game.player("player-two");
          const decks = [p, q].map((player) => player.zone("main-deck"));
          resolveEntryTop(game);
          expect(game.state.objects[source.objectId]?.zone).toBe("field");
          expect(game.state.objects[source.objectId]?.activationStates.has("imbued")).toBe(
            payment === "matching",
          );
          expect(game.state.decision?.kind).toBe("announce-triggered-ability");
          const restored = restoreImbuedEntry(game);
          for (const branch of [game, restored]) {
            answerDecision(branch, "announce-triggered-ability", {
              targets: { "target-player": [branch.player(targetId).id] },
            });
            expect(branch.state.stack).toHaveLength(1);
            expect(branch.player(p.id).zone("main-deck")).toEqual(decks[0]);
            expect(branch.player(q.id).zone("main-deck")).toEqual(decks[1]);
            passEffectsStack(branch);
            for (const [index, player] of [p, q].entries()) {
              const milled =
                payment === "matching" && player.id === targetId ? Math.min(deckSize, 2) : 0;
              expect(branch.player(player.id).zone("main-deck")).toEqual(
                decks[index]!.slice(milled),
              );
              expect(branch.player(player.id).zone("graveyard")).toEqual(
                decks[index]!.slice(0, milled),
              );
              expect(branch.state.players[player.id]?.lost).toBe(false);
            }
            expect(branch.state.decision).toBeNull();
            expect(branch.state.stack).toHaveLength(0);
          }
          expect(game.state).toEqual(restored.state);
        });

  it("rejects non-player targets and an opponent answering the controller's trigger atomically", () => {
    const { game, source } = imbuedEntryFixture(splashingSpearguard, 3);
    resolveEntryTop(game);
    const before = game.state;
    for (const targets of [
      [],
      [source.objectId],
      [game.player("player-one").id, game.player("player-two").id],
    ]) {
      expect(() =>
        answerDecision(game, "announce-triggered-ability", {
          targets: { "target-player": targets },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    const decision = game.state.decision!;
    expect(() =>
      game.player("player-two").execute({
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: { targets: { "target-player": [game.player("player-one").id] } },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
  });

  it("retains the departed source's imbued state for its pending trigger after restoration", () => {
    const { game, source } = imbuedEntryFixture(splashingSpearguard, 3);
    const q = game.player("player-two"),
      deck = q.zone("main-deck");
    resolveEntryTop(game);
    answerDecision(game, "announce-triggered-ability", { targets: { "target-player": [q.id] } });
    destroyEntrySource(game, source.objectId);
    expect(q.zone("main-deck")).toEqual(deck);
    for (const branch of [game, restoreImbuedEntry(game)]) {
      passEffectsStack(branch);
      expect(branch.player(q.id).zone("main-deck")).toEqual(deck.slice(2));
      expect(
        branch
          .player(q.id)
          .zone("graveyard")
          .map((ref) => ref.objectId),
      ).toEqual(expect.arrayContaining(deck.slice(0, 2).map((ref) => ref.objectId)));
    }
  });
});
