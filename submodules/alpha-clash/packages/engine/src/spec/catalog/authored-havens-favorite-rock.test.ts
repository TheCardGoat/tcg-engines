import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcCardDefinition } from "@tcg/alpha-clash-types";
import { projectState } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const rock = getCard("ac-ac2-088");
const blue: AcActionCard = {
  id: "rock-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...blue, id: "rock-red", name: "Red", colors: ["red"] };
const seed: AcActionCard = {
  ...blue,
  id: "rock-seed",
  effects: [
    {
      type: "addCounters",
      counter: "collection",
      amount: 5,
      target: { type: "card", zones: ["accessory"], chosen: true },
    },
  ],
};
const four: AcActionCard = {
  ...seed,
  id: "rock-four",
  effects: [
    {
      type: "addCounters",
      counter: "collection",
      amount: 4,
      target: { type: "card", zones: ["accessory"], chosen: true },
    },
  ],
};
const suppress: AcActionCard = {
  ...blue,
  id: "rock-suppress",
  effects: [
    { type: "suppressAbilities", target: { type: "card", zones: ["accessory"], chosen: true } },
  ],
};
const bounce: AcActionCard = {
  ...blue,
  id: "rock-bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["accessory"], chosen: true } }],
};
const rivaled: AcClashCard = {
  id: "rock-rivaled",
  name: "Rivaled",
  cardType: "clash",
  colors: ["blue"],
  cost: { total: 0 },
  attack: 1,
  defense: 3,
  keywords: ["rivaled"],
};
const bound: AcClashCard = { ...rivaled, id: "rock-bound", name: "Bound", keywords: ["bound"] };
function fixture(
  deck: readonly AcCardDefinition[] = [blue, red, blue],
  resources: readonly AcCardDefinition[] = [blue, blue, blue],
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [blue, red, seed, four, suppress, bounce, rivaled, bound],
    playerOne: {
      accessory: [rock, rock],
      resource: resources,
      hand: [blue, seed, seed, four, suppress, suppress, bounce, bounce, rock],
      deck,
    },
    playerTwo: { deck: [red, red, red] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function prime(g: Spec, count = 5, both = false) {
  const cards = g.instances(rock).filter((c) => c.zone === "accessory");
  g.playerOne.play(count === 5 ? seed : four, cards[0]);
  settle(g);
  if (both) {
    g.playerOne.play(seed, cards[1]);
    settle(g);
  }
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  return cards;
}
function visible(g: Spec, viewer: "player-one" | "player-two" | "spectator") {
  return projectState(g.state, viewer).cards.filter((c) => c.zone === "deck" && c.name !== null);
}
it("uses the printed three-resource cost with two blue pips", () => {
  if (rock.cardType !== "accessory") throw new Error("Expected Relic");
  expect(rock.cost).toEqual({ total: 3, pips: { blue: 2 } });
});
it("lets only its controller see the current top deck card", () => {
  const g = fixture();
  expect(visible(g, "player-one").map((c) => c.instanceId)).toEqual([
    g.state.deckOrder["player-one"][0],
  ]);
  expect(visible(g, "player-two")).toEqual([]);
  expect(visible(g, "spectator")).toEqual([]);
});
it("does not reveal the rest of either deck", () => {
  const g = fixture();
  expect(visible(g, "player-one")).toHaveLength(1);
  expect(
    projectState(g.state, "player-one").cards.filter((c) => c.zone === "deck" && c.name === null),
  ).toHaveLength(5);
});
it("updates the visible top after a normal draw", () => {
  const g = fixture();
  const before = g.state.deckOrder["player-one"][0];
  prime(g);
  expect(visible(g, "player-one").map((c) => c.instanceId)).toEqual([
    g.state.deckOrder["player-one"][0],
  ]);
  expect(visible(g, "player-one")[0].instanceId).not.toBe(before);
});
it("puts only the current top card into resources ready and ends the Resource Step", () => {
  const g = fixture();
  const [source] = prime(g);
  const deck = [...g.state.deckOrder["player-one"]];
  g.playerOne.activate(source, 0);
  expect(g.state.cards[deck[0]].zone).toBe("resource");
  expect(g.state.cards[deck[0]].ready).toBe(true);
  expect(g.state.deckOrder["player-one"]).toEqual(deck.slice(1));
  expect(g.state.phase).toEqual({ name: "primary" });
  expect(source.counters.collection).toBe(5);
});
it("does not allow a normal deployment after the Rock resource", () => {
  const g = fixture();
  const [source] = prime(g);
  g.playerOne.activate(source, 0);
  expect(
    g.fail({
      type: "deployResource",
      playerId: "player-one",
      cardId: g.playerOne.at(blue, "hand").instanceId,
    }),
  ).toBeTruthy();
});
it("does not allow the Rock ability after a normal deployment", () => {
  const g = fixture();
  const [source] = prime(g);
  g.playerOne.deploy(blue);
  expect(g.playerOne.activateFail(source, 0)).toContain("Resource Step");
});
it("does not allow a second Rock to supply a second resource", () => {
  const g = fixture();
  const [first, second] = prime(g, 5, true);
  g.playerOne.activate(first, 0);
  expect(g.playerOne.activateFail(second, 0)).toContain("Resource Step");
});
it("rejects fewer than five Collection Counters", () => {
  const g = fixture();
  const [source] = prime(g, 4);
  const before = structuredClone(g.state);
  expect(g.playerOne.activateFail(source, 0)).toContain("condition");
  expect(g.state).toEqual(before);
});
it("rejects the same ability during Primary Phase", () => {
  const g = fixture();
  const [source] = prime(g);
  g.playerOne.turn("skip");
  expect(g.playerOne.activateFail(source, 0)).toContain("Resource Step");
});
it("does not search past a Rivaled top card or move it elsewhere", () => {
  const g = fixture([blue, rivaled, red]);
  const [source] = prime(g);
  const deck = [...g.state.deckOrder["player-one"]];
  g.playerOne.activate(source, 0);
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
  expect(g.state.cards[deck[0]].zone).toBe("deck");
  expect(g.state.phase).toEqual({ name: "expansion", step: "resource" });
  g.playerOne.deploy(blue);
});
it("does not draw or lose when no deck card remains", () => {
  const g = fixture([blue]);
  const [source] = prime(g);
  g.playerOne.activate(source, 0);
  expect(g.state.phase).toEqual({ name: "expansion", step: "resource" });
  expect(g.state.deckOrder["player-one"]).toEqual([]);
  g.playerOne.deploy(blue);
});
it("preserves the Resource Step and top-card permission after saving", () => {
  const g = fixture();
  const [source] = prime(g);
  const saved = Spec.fromState(structuredClone(g.state));
  expect(visible(saved, "player-one")).toHaveLength(1);
  saved.playerOne.activate(saved.state.cards[source.instanceId], 0);
  expect(saved.state.phase).toEqual({ name: "primary" });
});
it("suppression removes top-card visibility", () => {
  const g = fixture();
  for (const source of g.instances(rock).filter((c) => c.zone === "accessory")) {
    g.playerOne.play(suppress, source);
    settle(g);
  }
  expect(visible(g, "player-one")).toEqual([]);
});
it("the permission ends when every Rock leaves play", () => {
  const g = fixture();
  for (const source of g.instances(rock).filter((c) => c.zone === "accessory")) {
    g.playerOne.play(bounce, source);
    settle(g);
  }
  expect(visible(g, "player-one")).toEqual([]);
});
it("a Rock in hand or resources grants no deck visibility", () => {
  const g = Spec.fromFixture({
    definitions: [blue],
    playerOne: { hand: [rock], resource: [rock], deck: [blue, blue] },
  });
  expect(visible(g, "player-one")).toEqual([]);
});
it("requires its controller to pay both blue pips when playing it", () => {
  const g = fixture(undefined, [red, red, blue]);
  expect(g.playerOne.playFail(g.playerOne.at(rock, "hand"))).toBeTruthy();
});
it("a conflicting Bound top card stays in place and does not consume the resource deployment", () => {
  const g = fixture([blue, bound, red], [blue, blue, bound]);
  const [source] = prime(g);
  const deck = [...g.state.deckOrder["player-one"]];
  g.playerOne.activate(source, 0);
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
  expect(g.state.phase).toEqual({ name: "expansion", step: "resource" });
  g.playerOne.deploy(blue);
});
for (const step of ["draw"] as const)
  it(`does not activate during the ${step} step of Expansion`, () => {
    const g = fixture();
    const [source] = prime(g);
    const state = structuredClone(g.state);
    state.phase = { name: "expansion", step };
    const loaded = Spec.fromState(state);
    expect(loaded.playerOne.activateFail(loaded.state.cards[source.instanceId], 0)).toContain(
      "Resource Step",
    );
  });
it("the same Rock can supply a resource on a later turn", () => {
  const g = fixture([blue, red, blue, red, blue]);
  const [source] = prime(g);
  g.playerOne.activate(source, 0);
  g.playerOne.endTurn();
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  const top = g.state.deckOrder["player-one"][0];
  g.playerOne.activate(source, 0);
  expect(g.state.cards[top].zone).toBe("resource");
  expect(g.state.phase).toEqual({ name: "primary" });
});
it("looking at the top card does not reveal it in a public log", () => {
  const g = fixture();
  const [source] = prime(g);
  const start = g.state.moveLog.length;
  g.playerOne.activate(source, 0);
  expect(
    g.state.moveLog.slice(start).filter((entry) => entry.type === "effect.look"),
  ).toMatchObject([{ public: false, playerId: "player-one" }]);
});
