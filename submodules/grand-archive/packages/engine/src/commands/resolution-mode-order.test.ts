import { expect, it } from "vitest";
import { fireball, spiritOfFire, woodlandSquirrels } from "@tcg/grand-archive-cards";
import type { GrandArchiveCard, GrandArchiveExecutableAbility } from "@tcg/grand-archive-types";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";

// Playing Cards — Resolution, General Rule 2: instructions resolve top to bottom.
it.each(
  [false, true].flatMap((restore) => [
    { restore, modeIds: ["draw", "discard"], repeat: false },
    { restore, modeIds: ["discard", "draw"], repeat: false },
    { restore, modeIds: ["discard", "draw", "draw"], repeat: true },
  ]),
)(
  "resolves deferred modes in printed order: $modeIds, repeated=$repeat, restored=$restore",
  ({ modeIds, repeat, restore }) => {
    if (fireball.layout.kind !== "single-faced") throw new Error("Expected face");
    const card: GrandArchiveCard<GrandArchiveExecutableAbility> = {
      ...fireball,
      canonicalId: "resolution-mode-order",
      slug: "resolution-mode-order",
      layout: {
        kind: "single-faced",
        face: {
          ...fireball.layout.face,
          id: "resolution-mode-order:face:default",
          catalogId: "resolution-mode-order",
          cost: { kind: "reserve", amount: 0 },
          abilities: [
            {
              id: "resolution-mode-order-a1",
              kind: "card-resolution",
              text: "Choose two. Draw a card. Put all cards in your hand into your graveyard.",
              effect: {
                kind: "select-modes",
                declared: "resolution",
                choose: { kind: "exactly", amount: repeat ? 3 : 2 },
                allowRepeat: repeat,
                modes: [
                  {
                    id: "draw",
                    text: "Draw a card",
                    effect: { kind: "draw", player: "controller", amount: 1 },
                  },
                  {
                    id: "discard",
                    text: "Put your hand into your graveyard",
                    effect: {
                      kind: "move",
                      subject: {
                        kind: "each",
                        collection: { zones: ["hand"], player: "controller" },
                      },
                      from: "hand",
                      destination: { zone: "graveyard" },
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    };
    let game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        zones: { hand: [card], "main-deck": [woodlandSquirrels, woodlandSquirrels] },
      },
      playerTwo: { id: "p2", champion: spiritOfFire },
    });
    const deck = game
      .player("p1")
      .zone("main-deck")
      .map((card) => card.objectId);
    const beforeAnnouncement = game.state;
    expect(() =>
      game
        .player("p1")
        .execute({ move: "activate-card", cardId: game.player("p1").card(card).objectId, modeIds }),
    ).toThrow();
    expect(game.state).toBe(beforeAnnouncement);
    game
      .player("p1")
      .execute({ move: "activate-card", cardId: game.player("p1").card(card).objectId });
    for (let step = 0; step < 4 && !game.state.decision; step++) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
      game.player(wait.playerId).pass();
    }
    expect(game.state.decision?.kind).toBe("resolve-effect-choice");
    if (restore)
      game = GrandArchiveTestEngine.fromState(
        game.program,
        restoreGrandArchiveMatchSnapshot(
          game.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
        ),
      );
    const decision = game.state.decision;
    if (!decision) throw new Error("Expected mode choice");
    expect(
      game
        .player(decision.playerId)
        .legalCommands()
        .some(
          ({ command }) =>
            command.move === "answer-decision" &&
            Array.isArray(command.answer) &&
            command.answer.length === (repeat ? 3 : 2) &&
            command.answer.filter((id) => id === "draw").length === (repeat ? 2 : 1) &&
            command.answer.filter((id) => id === "discard").length === 1,
        ),
    ).toBe(true);
    game.player(decision.playerId).execute({
      move: "answer-decision",
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      answer: modeIds,
    });
    for (let step = 0; step < 4 && game.state.stack.length; step++) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
      game.player(wait.playerId).pass();
    }
    expect(game.state.stack).toHaveLength(0);
    expect(deck.filter((id) => game.state.objects[id]?.zone === "graveyard")).toHaveLength(
      repeat ? 2 : 1,
    );
    expect(game.player("p1").zone("hand")).toHaveLength(0);
  },
);
