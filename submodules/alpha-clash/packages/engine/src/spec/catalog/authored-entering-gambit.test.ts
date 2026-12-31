import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcCardDefinition, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const gambit = getCard("ac-ac4-111");
const resource: AcActionCard = {
  id: "gambit-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "gambit-harbinger",
  name: "Harbinger",
  cardType: "clash",
  affiliation: "harbinger",
  colors: ["blue"],
  cost: { total: 4 },
  attack: 3,
  defense: 10,
  abilities: [
    {
      kind: "triggered",
      text: "Enter: gain one health",
      trigger: { event: "enterPlay" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
  ],
};
const tail: AcActionCard = { ...resource, id: "gambit-tail", name: "Tail" };
const negate: AcActionCard = {
  ...resource,
  id: "gambit-negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
function fixture(
  deck: readonly AcCardDefinition[] = [resource, resource, body, tail],
  resources = [resource, resource],
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [resource, body, tail, negate, ...deck, ...resources],
    playerOne: {
      health: 20,
      hand: [gambit],
      resource: resources,
      deck: [resource, resource, body, tail],
    },
    playerTwo: { health: 20, hand: [negate], deck },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(g: Spec, player: "player-one" | "player-two" = "player-two") {
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(gambit, "hand").instanceId,
    targetId: player,
  });
  settle(g);
}
it.each(["player-one", "player-two"] as const)(
  "diminishes and reveals the same declared player: %s",
  (player) => {
    const g = fixture();
    play(g, player);
    const p = g.asPlayer(player);
    expect(p.instances(resource).filter((c) => c.zone === "oblivion")).toHaveLength(2);
    const entered = p.at(body, "clash");
    expect(entered.ready).toBe(false);
    expect(entered.owner).toBe(player);
    expect(entered.controller).toBe(player);
    expect(p.health()).toBe(21);
    expect(g.state.clashEnteredThisTurn[player]).toBe(1);
    expect(g.state.deckOrder[player].map((id) => g.state.cards[id].definitionId)).toEqual([
      tail.id,
    ]);
    const other = player === "player-one" ? "player-two" : "player-one";
    expect(g.state.deckOrder[other]).toHaveLength(4);
    expect(g.asPlayer(other).health()).toBe(20);
  },
);
it.each([
  { label: "cost five", card: { ...body, id: "gambit-expensive", cost: { total: 5 } } },
  {
    label: "wrong affiliation",
    card: { ...body, id: "gambit-alpha", affiliation: "alpha" as const },
  },
  { label: "Action", card: resource },
  { label: "cannot enter", card: { ...body, id: "gambit-cannot", cannotPutIntoPlay: true } },
])("leaves a revealed $label on top", ({ card }) => {
  const g = fixture([resource, resource, card, tail]);
  play(g);
  expect(g.state.deckOrder["player-two"].map((id) => g.state.cards[id].definitionId)).toEqual([
    card.id,
    tail.id,
  ]);
  expect(g.playerTwo.instances(card).filter((c) => c.zone === "clash")).toHaveLength(0);
  expect(g.playerTwo.health()).toBe(20);
});
it.each([0, 1, 2])("handles a deck of %s cards without a draw loss", (count) => {
  const g = fixture(Array.from({ length: count }, () => resource));
  play(g);
  expect(g.state.deckOrder["player-two"]).toEqual([]);
  expect(g.playerTwo.instances(resource).filter((c) => c.zone === "oblivion")).toHaveLength(count);
  expect(g.state.phase.name).not.toBe("complete");
});
it("puts a qualifying third and final card into play", () => {
  const g = fixture([resource, resource, body]);
  play(g);
  expect(g.playerTwo.at(body, "clash").ready).toBe(false);
  expect(g.state.deckOrder["player-two"]).toEqual([]);
  expect(g.state.phase.name).not.toBe("complete");
});
it("accepts a zero-cost Harbinger", () => {
  const cheap: AcClashCard = { ...body, id: "gambit-cheap", cost: { total: 0 } };
  const g = fixture([resource, resource, cheap, tail]);
  play(g);
  expect(g.playerTwo.at(cheap, "clash").ready).toBe(false);
});
it("negation prevents both diminishing and entry", () => {
  const g = fixture();
  const before = [...g.state.deckOrder["player-two"]];
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(gambit, "hand").instanceId,
    targetId: "player-two",
  });
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.deckOrder["player-two"]).toEqual(before);
  expect(g.playerTwo.instances(body).filter((c) => c.zone === "clash")).toHaveLength(0);
});
it("retains the declared player in a saved response", () => {
  const g = fixture();
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(gambit, "hand").instanceId,
    targetId: "player-two",
  });
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.playerTwo.at(body, "clash").ready).toBe(false);
  expect(g.state.deckOrder["player-two"]).toHaveLength(4);
});
it.each([undefined, "not-a-player"])(
  "rejects missing or invalid player targets before payment: %s",
  (targetId) => {
    const g = fixture();
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "playCard",
        playerId: "player-one",
        cardId: g.playerOne.at(gambit, "hand").instanceId,
        targetId,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it.each([
  { label: "total cost", resources: [resource] },
  {
    label: "two blue pips",
    resources: [resource, { ...resource, id: "gambit-red", colors: ["red"] as const }],
  },
])("enforces $label before resolution", ({ resources }) => {
  const g = fixture(undefined, resources);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "playCard",
      playerId: "player-one",
      cardId: g.playerOne.at(gambit, "hand").instanceId,
      targetId: "player-two",
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
