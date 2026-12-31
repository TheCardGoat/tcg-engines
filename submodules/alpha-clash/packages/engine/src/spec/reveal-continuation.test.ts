import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcEffect } from "@tcg/alpha-clash-types";
import { projectState } from "../projection.ts";
import { Spec } from "../testing/index.ts";

// Internal effect-lifetime tests. These synthetic definitions are not native visual fixtures.
const leaf: AcActionCard = {
  id: "reveal-leaf",
  name: "Leaf",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const pause: AcEffect = { type: "optional", prompt: "Continue", effects: [] };
function fixture(tail: readonly AcEffect[], initialReveal = true) {
  const action: AcActionCard = {
    ...leaf,
    id: "reveal-sequence",
    name: "Sequence",
    effects: initialReveal
      ? [
          { type: "lookTopCard", controller: "friendly", binding: "top" },
          { type: "revealCards", target: { type: "bound", binding: "top" } },
          ...tail,
        ]
      : tail,
  };
  const game = Spec.fromFixture({
    turnNumber: 3,
    definitions: [leaf, action],
    playerOne: { hand: [action, leaf], deck: [leaf, leaf] },
    playerTwo: { deck: [leaf] },
  });
  const top = game.state.deckOrder["player-one"][0];
  game.playerOne.play(action);
  while (game.state.responseWindow && !game.state.pendingChoices.length)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
  return { game, top };
}
function answer(game: Spec, optionId: string) {
  const choice = game.state.pendingChoices[0];
  game.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}
function face(game: Spec, id: string) {
  return projectState(game.state, "player-two").cards.find((card) => card.instanceId === id)
    ?.definitionId;
}
it("retains a public reveal across nested optional choices, then hides it on completion", () => {
  const { game, top } = fixture([{ type: "optional", prompt: "Outer", effects: [pause] }]);
  expect(face(game, top)).toBe(leaf.id);
  answer(game, "yes");
  expect(game.state.pendingChoices).toHaveLength(1);
  expect(face(game, top)).toBe(leaf.id);
  answer(game, "no");
  expect(game.state.pendingChoices).toHaveLength(0);
  expect(face(game, top)).toBeNull();
});
it("invalidates the reveal when a native shuffle precedes another choice", () => {
  const { game, top } = fixture([
    {
      type: "optional",
      prompt: "Shuffle",
      effects: [{ type: "shuffleDeck", controller: "friendly" }, pause],
    },
  ]);
  expect(face(game, top)).toBe(leaf.id);
  answer(game, "yes");
  expect(game.state.pendingChoices).toHaveLength(1);
  expect(face(game, top)).toBeNull();
});
it("does not carry the public reveal into a hidden hand after movement", () => {
  const { game, top } = fixture([
    {
      type: "optional",
      prompt: "Take",
      effects: [{ type: "returnToHand", target: { type: "bound", binding: "top" } }, pause],
    },
  ]);
  expect(face(game, top)).toBe(leaf.id);
  answer(game, "yes");
  expect(game.state.cards[top].zone).toBe("hand");
  expect(game.state.pendingChoices).toHaveLength(1);
  expect(face(game, top)).toBeNull();
});

it("ends reveal access when Foretell reorders the card, even if its position is unchanged", () => {
  const { game, top } = fixture([
    {
      type: "optional",
      prompt: "Order",
      effects: [{ type: "foretell", controller: "friendly", amount: 1 }, pause],
    },
  ]);
  expect(face(game, top)).toBe(leaf.id);
  answer(game, "yes");
  expect(face(game, top)).toBe(leaf.id);
  const order = game.state.pendingChoices[0];
  if (order.kind !== "modal") throw new Error("Expected Foretell ordering");
  const keepTop = order.options.find((option) => option.label.endsWith(": top of deck"));
  if (!keepTop) throw new Error("Missing top placement");
  answer(game, keepTop.id);
  expect(game.state.deckOrder["player-one"][0]).toBe(top);
  expect(game.state.pendingChoices).toHaveLength(1);
  expect(face(game, top)).toBeNull();
});

it.each([false, true])("top-pick public visibility follows revealWindow (%s)", (revealWindow) => {
  const { game } = fixture(
    [
      {
        type: "lookTopPick",
        amount: 2,
        target: { type: "card", controller: "friendly", zones: ["deck"] },
        ...(revealWindow ? { revealWindow: true as const } : {}),
      },
    ],
    false,
  );
  expect(game.state.pendingChoices).toHaveLength(1);
  const publicFaces = projectState(game.state, "player-two").cards.filter(
    (card) => card.zone === "deck" && card.definitionId,
  );
  expect(publicFaces).toHaveLength(revealWindow ? 2 : 0);
  expect(projectState(game.state, "player-two").pendingChoices).toHaveLength(0);
});
it("revealHand exposes only the revealed hand until its continuation completes", () => {
  const { game } = fixture(
    [{ type: "revealHand", target: { type: "player", controller: "friendly" } }, pause],
    false,
  );
  const visibleHand = () =>
    projectState(game.state, "player-two").cards.filter(
      (card) => card.owner === "player-one" && card.zone === "hand" && card.definitionId,
    );
  expect(visibleHand()).toHaveLength(1);
  expect(
    projectState(game.state, "player-two").cards.filter(
      (card) => card.zone === "deck" && card.definitionId,
    ),
  ).toHaveLength(0);
  answer(game, "no");
  expect(visibleHand()).toHaveLength(0);
});
it("revealTopChoice grants the public face but keeps its options with the chooser", () => {
  const { game, top } = fixture(
    [{ type: "revealTopChoice", binding: "top", take: [], decline: [] }],
    false,
  );
  expect(face(game, top)).toBe(leaf.id);
  expect(projectState(game.state, "player-two").pendingChoices).toHaveLength(0);
  const choice = game.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Expected top choice");
  answer(game, choice.options[0].id);
  expect(face(game, top)).toBeNull();
});
