import {
  previewGrandArchiveStarcalling,
  serializeGrandArchiveMatchSnapshot,
  restoreGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { describe, expect, it } from "vitest";

import { lineageTestChampion, proveChampionLineage } from "../../../testing/champion-lineage.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { astraSight } from "../actions/astra-sight.ts";
import { cometfall } from "../actions/cometfall.ts";
import { arisannaAstralZenith } from "./arisanna-astral-zenith.ts";

/** @covers q3huqj5bba-a1 */
describe("arisanna-astral-zenith — Lineage", () => {
  proveChampionLineage({
    card: arisannaAstralZenith,
    lineageName: "Arisanna",
    level: 3,
    memoryCost: 3,
  });
});

/** @covers q3huqj5bba-a2 */
describe("Arisanna, Astral Zenith — free Starcalling", () => {
  it("pays zero rather than a card's Starcalling cost", () => {
    const starter = lineageTestChampion("Arisanna", 0);
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion: starter,
        lineage: [
          lineageTestChampion("Arisanna", 1),
          lineageTestChampion("Arisanna", 2),
          arisannaAstralZenith,
        ],
        zones: {
          hand: [astraSight],
          "main-deck": [cometfall, woodlandSquirrels, woodlandSquirrels],
        },
      },
      playerTwo: { champion: starter },
    });
    const player = game.player("player-one");
    player.activate(astraSight);
    passEffectsStack(game);
    const glimpse = game.state.decision;
    if (glimpse?.kind !== "resolve-glimpse") throw new Error("Expected Glimpse");
    const called = player.card(cometfall, { zone: "main-deck" });
    answerDecision(game, "resolve-glimpse", {
      kind: "starcall",
      cardId: called.objectId,
      bottom: glimpse.cardIds.filter((id) => id !== called.objectId),
      costOptionIndex: 1,
    });
    expect(game.state.objects[called.objectId]!.activationStates.has("starcalled")).toBe(true);
  });
});

describe("Arisanna replacement allowance", () => {
  it.each(
    ["player-one", "player-two"].flatMap((actor) =>
      [0, 1].map((firstChoice) => ({ actor, firstChoice })),
    ),
  )(
    "only consumes the allowance for $actor when selected (choice $firstChoice)",
    ({ actor, firstChoice }) => {
      const starter = lineageTestChampion("Arisanna", 0);
      const owner = {
        champion: starter,
        lineage: [
          lineageTestChampion("Arisanna", 1),
          lineageTestChampion("Arisanna", 2),
          arisannaAstralZenith,
        ],
        zones: {
          hand: [astraSight],
          "main-deck": [astraSight, astraSight, astraSight, astraSight, astraSight],
        },
      };
      const opponent = {
        champion: starter,
        zones: { "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels) },
      };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "player-one" ? "playerOne" : "playerTwo",
        playerOne: actor === "player-one" ? owner : opponent,
        playerTwo: actor === "player-two" ? owner : opponent,
      });
      const player = game.player(actor);
      player.activate(astraSight);
      passEffectsStack(game);
      const first = game.state.decision;
      if (first?.kind !== "resolve-glimpse") throw new Error("Expected first Glimpse");
      answerDecision(game, "resolve-glimpse", {
        kind: "starcall",
        cardId: first.cardIds[0],
        bottom: [],
        costOptionIndex: firstChoice,
      });
      passEffectsStack(game);
      const second = game.state.decision;
      if (second?.kind !== "resolve-glimpse") throw new Error("Expected second Glimpse");
      game = GrandArchiveTestEngine.fromState(
        game.program,
        restoreGrandArchiveMatchSnapshot(
          game.program,
          serializeGrandArchiveMatchSnapshot(game.state),
        ),
      );
      const before = structuredClone(game.state);
      const preview = previewGrandArchiveStarcalling(game.program, game.state, {
        playerId: player.id,
        expectedStateVersion: game.state.stateVersion,
        decisionId: second.id,
        cardId: second.cardIds[0]!,
        bottom: [],
        draft: {},
      });
      expect(game.state).toEqual(before);
      expect(preview.paymentSteps.some((step) => step.kind === "cost-option")).toBe(
        firstChoice === 0,
      );
      answerDecision(game, "resolve-glimpse", { kind: "reorder", top: second.cardIds, bottom: [] });
      passEffectsStack(game);
      const turn = game.state.turn.number;
      advanceToMain(game, actor, turn);
      game.player(actor).activate(game.player(actor).cards(astraSight, { zone: "hand" })[0]!);
      passEffectsStack(game);
      const nextTurn = game.state.decision;
      if (nextTurn?.kind !== "resolve-glimpse") throw new Error("Expected next-turn Glimpse");
      const renewed = previewGrandArchiveStarcalling(game.program, game.state, {
        playerId: player.id,
        expectedStateVersion: game.state.stateVersion,
        decisionId: nextTurn.id,
        cardId: nextTurn.cardIds[0]!,
        bottom: [],
        draft: {},
      });
      expect(renewed.paymentSteps.some((step) => step.kind === "cost-option")).toBe(true);
    },
  );
});
