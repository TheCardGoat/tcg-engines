import { expect, it } from "vite-plus/test";
import type { AcActionCard, AcClashCard, AcCardDefinition } from "@tcg/alpha-clash-types";
import { Spec } from "../testing/index.ts";
import { projectState } from "../projection.ts";
const body: AcClashCard = {
  id: "window-a",
  name: "A",
  cardType: "clash",
  affiliation: "alpha-hunter",
  colors: [],
  cost: { total: 1 },
  attack: 1,
  defense: 8,
};
const b: AcClashCard = { ...body, id: "window-b", name: "B", cost: { total: 2 } };
const c: AcClashCard = { ...body, id: "window-c", name: "C", cost: { total: 3 } };
const d: AcClashCard = { ...body, id: "window-d", name: "D", cost: { total: 0 } };
const select: AcActionCard = {
  id: "window-select",
  name: "Select",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    { type: "revealTop", controller: "friendly", count: 3, remainder: "topOfDeck" },
    {
      type: "selectCards",
      target: {
        type: "card",
        cardTypes: ["clash"],
        affiliations: ["alpha-hunter"],
        zones: ["deck"],
        controller: "friendly",
      },
      fromTop: 3,
      moveRequirement: "clash",
      distinctNames: true,
      combinedCostAtMost: 3,
      min: 0,
      max: 2,
      then: [
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "selected", zones: ["deck"] },
          destination: "clash",
        },
      ],
    },
  ],
};
function fixture(deck: readonly AcCardDefinition[] = [body, b, c, d], action = select) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [action, body, ...deck],
    playerOne: { hand: [action], deck },
    playerTwo: { deck: [body] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") throw new Error("Expected selection");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
  settle(g);
}
function labels(g: Spec) {
  const c = g.state.pendingChoices[0];
  if (c?.kind !== "modal") return [];
  return c.options.map((o) => o.label);
}
it("reveals three without reversing deck order or changing unpicked object identity", () => {
  const g = fixture();
  const original = [...g.state.deckOrder["player-one"]];
  const versions = original.map((id) => g.state.cards[id].objectVersion ?? 0);
  g.playerOne.play(select);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toEqual(original);
  expect(original.map((id) => g.state.cards[id].objectVersion ?? 0)).toEqual(versions);
  expect(g.state.moveLog.filter((l) => l.type === "effect.reveal").map((l) => l.message)).toEqual([
    "A is revealed.",
    "B is revealed.",
    "C is revealed.",
  ]);
  expect(labels(g)).toEqual(["A", "B", "C", "Done"]);
  choose(g, "Done");
  expect(g.state.deckOrder["player-one"]).toEqual(original);
});
it("requires all picks before entry and admits two different names with combined cost three", () => {
  const g = fixture();
  g.playerOne.play(select);
  settle(g);
  choose(g, "A");
  expect(g.playerOne.at(body, "deck")).toBeDefined();
  expect(labels(g)).toEqual(["B", "Done"]);
  choose(g, "B");
  expect(g.playerOne.at(body, "clash")).toBeDefined();
  expect(g.playerOne.at(b, "clash")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId)).toEqual([
    c.id,
    d.id,
  ]);
});
it("can take one card and preserves the order of every remaining card", () => {
  const g = fixture();
  g.playerOne.play(select);
  settle(g);
  choose(g, "B");
  choose(g, "Done");
  expect(g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId)).toEqual([
    body.id,
    c.id,
    d.id,
  ]);
});
it("a three-cost pick leaves no budget for another positive-cost card", () => {
  const g = fixture();
  g.playerOne.play(select);
  settle(g);
  choose(g, "C");
  expect(g.playerOne.at(c, "clash")).toBeDefined();
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("different definitions with the same printed name cannot both be selected", () => {
  const duplicate = { ...body, id: "window-duplicate", name: "a", cost: { total: 0 } };
  const g = fixture([body, duplicate, b]);
  g.playerOne.play(select);
  settle(g);
  choose(g, "A");
  expect(labels(g)).not.toContain("a");
  choose(g, "B");
  expect(g.playerOne.at(duplicate, "deck")).toBeDefined();
});
it("zero-cost cards can be paired with a three-cost pick", () => {
  const g = fixture([c, d, body]);
  g.playerOne.play(select);
  settle(g);
  choose(g, "C");
  expect(labels(g)).toEqual(["D", "Done"]);
  choose(g, "D");
  expect(g.playerOne.at(d, "clash")).toBeDefined();
});
it("treats an X initial cost as zero while that card is in the deck", () => {
  const x: AcClashCard = { ...body, id: "window-x", name: "X", cost: { total: 0, x: true } };
  const g = fixture([c, x, body]);
  g.playerOne.play(select);
  settle(g);
  choose(g, "C");
  choose(g, "X");
  expect(g.playerOne.at(x, "clash")).toBeDefined();
});
it("excludes the fourth card even when it is the only eligible Clash", () => {
  const other: AcClashCard = {
    ...body,
    id: "window-other",
    name: "Other",
    affiliation: "harbinger",
  };
  const g = fixture([other, other, other, d]);
  g.playerOne.play(select);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(d, "deck")).toBeDefined();
});
it("excludes Clashes prohibited from being put into play", () => {
  const prohibited: AcClashCard = {
    ...body,
    id: "window-prohibited",
    name: "Prohibited",
    cannotPutIntoPlay: true,
  };
  const g = fixture([prohibited, b, c]);
  g.playerOne.play(select);
  settle(g);
  expect(labels(g)).not.toContain("Prohibited");
  choose(g, "Done");
});
it.each([{ deck: [] }, { deck: [body] }, { deck: [body, b] }])(
  "reveals only the cards that exist in a short deck",
  ({ deck }) => {
    const g = fixture(deck);
    g.playerOne.play(select);
    settle(g);
    expect(g.state.moveLog.filter((l) => l.type === "effect.reveal")).toHaveLength(deck.length);
    if (g.state.pendingChoices.length) choose(g, "Done");
    expect(g.state.deckOrder["player-one"]).toHaveLength(deck.length);
  },
);
it("preserves the selected name and budget through a save", () => {
  const g = fixture();
  g.playerOne.play(select);
  settle(g);
  choose(g, "B");
  const saved = Spec.fromState(structuredClone(g.state));
  expect(labels(saved)).toEqual(["A", "Done"]);
  choose(saved, "A");
  expect(saved.playerOne.at(b, "clash")).toBeDefined();
  expect(saved.playerOne.at(body, "clash")).toBeDefined();
});
it("rejects an out-of-window or wrong-player option without changing selection", () => {
  const g = fixture();
  g.playerOne.play(select);
  settle(g);
  const c = g.state.pendingChoices[0];
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: "0" }),
  ).toBeTruthy();
  expect(
    g.fail({
      type: "resolveChoice",
      playerId: c.playerId,
      choiceId: c.id,
      optionId: g.playerOne.at(d, "deck").instanceId,
    }),
  ).toBeTruthy();
  expect(labels(g)).toEqual(["A", "B", "C", "Done"]);
});
it("mandatory reveal picks leave unpicked top cards in their original order", () => {
  const action: AcActionCard = {
    ...select,
    id: "window-pick",
    effects: [
      {
        type: "revealTop",
        controller: "friendly",
        count: 3,
        pick: { target: { type: "card", exactNames: ["B"] }, destination: "hand", amount: 1 },
        remainder: "topOfDeck",
      },
    ],
  };
  const g = fixture([body, b, c, d], action);
  g.playerOne.play(action);
  settle(g);
  expect(g.playerOne.at(b, "hand")).toBeDefined();
  expect(g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId)).toEqual([
    body.id,
    c.id,
    d.id,
  ]);
});

it("projects the entire public reveal window through successive selections, then hides it", () => {
  const g = fixture();
  const [first, second, third, hidden] = g.state.deckOrder["player-one"];
  g.playerOne.play(select);
  settle(g);
  const visible = () =>
    projectState(g.state, "player-two")
      .cards.filter((card) => card.zone === "deck" && card.definitionId)
      .map((card) => card.instanceId)
      .sort();
  expect(visible()).toEqual([first, second, third].sort());
  expect(projectState(g.state, "player-two").pendingChoices).toHaveLength(0);
  choose(g, "A");
  expect(visible()).toEqual([first, second, third].sort());
  expect(
    projectState(g.state, "player-two").cards.find((card) => card.instanceId === hidden)
      ?.definitionId,
  ).toBeNull();
  choose(g, "Done");
  expect(g.state.cards[first].zone).toBe("clash");
  expect(visible()).toEqual([]);
});
