import { afterEach, expect, it, vi } from "vite-plus/test";
import { skirmisher, tormentor, vanguard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
import { createAlphaClashExpert } from "./expert-oracle.ts";
import { alphaClashExpertCandidates } from "./candidates.ts";
import * as evaluation from "./evaluate.ts";
import * as searchState from "./search-state.ts";

afterEach(() => vi.restoreAllMocks());

it("serializes each immutable search position only once per decision", () => {
  const game = Spec.fromFixture({
    playerOne: { clash: [skirmisher], resource: 3 },
    playerTwo: { clash: [skirmisher], resource: 3 },
  });
  const key = vi.spyOn(searchState, "alphaClashSearchKey");
  const expert = createAlphaClashExpert({ maxNodes: 192 });
  const first = expert.decide(game.state, "player-one");
  expect(first.command).not.toBeNull();
  expect(first.diagnostics.nodesEvaluated).toBeGreaterThan(1);
  expect(new Set(key.mock.calls.map(([state]) => state)).size).toBe(key.mock.calls.length);
  // A later decision must build fresh identities after actual native mutation.
  if (!first.command) throw new Error("Expected a move");
  game.run(first.command);
  key.mockClear();
  const actor = searchState.alphaClashSearchActor(game.state);
  if (!actor) throw new Error("Expected priority");
  expect(expert.decide(game.state, actor).command).not.toBeNull();
  expect(key).toHaveBeenCalledWith(game.state);
  expect(new Set(key.mock.calls.map(([state]) => state)).size).toBe(key.mock.calls.length);
});

it("evaluates each resource candidate once while preserving stable value ordering", () => {
  const game = Spec.fromFixture({
    phase: { name: "expansion", step: "resource" },
    playerOne: { hand: [vanguard, skirmisher, tormentor, skirmisher] },
  });
  const hand = Object.values(game.state.cards).filter(
    (card) => card.zone === "hand" && card.controller === "player-one",
  );
  const expected = [...hand]
    .sort(
      (a, b) =>
        evaluation.alphaClashCardValue(game.state, a) -
        evaluation.alphaClashCardValue(game.state, b),
    )
    .map((card) => card.instanceId);
  const values = vi.spyOn(evaluation, "alphaClashCardValue");
  const candidates = alphaClashExpertCandidates(game.state, "player-one");
  expect(
    candidates
      .filter((command) => command.type === "deployResource")
      .map((command) => command.cardId),
  ).toEqual(expected);
  expect(values).toHaveBeenCalledTimes(hand.length);
});
