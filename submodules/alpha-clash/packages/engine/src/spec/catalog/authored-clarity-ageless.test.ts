import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard } from "@tcg/alpha-clash-types";
import { projectState } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const clarity = getCard("ac-ac1-047");
function card(name: string): AcActionCard {
  return {
    id: `clarity-${name}`,
    name,
    cardType: "action",
    subtype: "basic",
    colors: [],
    cost: { total: 0 },
    effects: [],
  };
}
const a = card("A"),
  b = card("B"),
  c = card("C"),
  d = card("D");
function fixture(
  health = 30,
  activePlayer: "player-one" | "player-two" = "player-two",
  deck = [a, b, c, d],
) {
  return Spec.fromFixture({
    turnNumber: 3,
    activePlayer,
    definitions: [a, b, c, d],
    playerOne: { contender: clarity, health, deck },
    playerTwo: { deck: [a, b, c, d] },
  });
}
function choose(g: Spec, optionId: string) {
  const choice = g.state.pendingChoices[0];
  g.run({ type: "resolveChoice", playerId: choice.playerId, choiceId: choice.id, optionId });
}
function order(g: Spec, label: string) {
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Missing order choice");
  const option = choice.options.find((o) => o.label === label);
  if (!option) throw new Error(`Missing ${label}`);
  choose(g, option.id);
}
function names(g: Spec) {
  return g.state.deckOrder["player-one"].map(
    (id) => g.state.definitions[g.state.cards[id].definitionId].name,
  );
}
it("orders the top two before the Expansion draw", () => {
  const g = fixture();
  g.playerTwo.endTurn();
  expect(g.state.phase).toEqual({ name: "expansion", step: "draw" });
  expect(g.playerOne.handCount()).toBe(0);
  choose(g, "yes");
  order(g, "B: top of deck");
  order(g, "A: bottom of deck");
  expect(g.playerOne.at(b, "hand")).toBeDefined();
  expect(names(g)).toEqual(["C", "D", "A"]);
  expect(g.state.phase).toEqual({ name: "expansion", step: "resource" });
});
it("declining still draws the original top card exactly once", () => {
  const g = fixture();
  g.playerTwo.endTurn();
  choose(g, "no");
  expect(g.playerOne.at(a, "hand")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(1);
  g.playerOne.pass();
  expect(g.playerOne.handCount()).toBe(1);
});
it("may bottom both cards in either order", () => {
  const g = fixture();
  g.playerTwo.endTurn();
  choose(g, "yes");
  order(g, "B: bottom of deck");
  order(g, "A: bottom of deck");
  expect(g.playerOne.at(c, "hand")).toBeDefined();
  expect(names(g)).toEqual(["D", "B", "A"]);
});
it("may keep both cards on top in either order", () => {
  const g = fixture();
  g.playerTwo.endTurn();
  choose(g, "yes");
  order(g, "B: top of deck");
  order(g, "A: top of deck");
  expect(g.playerOne.at(b, "hand")).toBeDefined();
  expect(names(g)).toEqual(["A", "C", "D"]);
});
it("does not trigger above thirty Health", () => {
  const g = fixture(31);
  g.playerTwo.endTurn();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(a, "hand")).toBeDefined();
});
it("does not trigger during the opponent's draw step", () => {
  const g = fixture(30, "player-one");
  g.playerOne.endTurn();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerTwo.at(a, "hand")).toBeDefined();
});
it.each([10, 9])("orders three on top then draws at %s Health", (health) => {
  const g = fixture(health, "player-one");
  g.playerOne.activate(clarity, 1);
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "modal") throw new Error("Missing order");
  expect(choice.options.every((o) => o.label.endsWith("top of deck"))).toBe(true);
  order(g, "C: top of deck");
  order(g, "A: top of deck");
  order(g, "B: top of deck");
  expect(g.playerOne.at(c, "hand")).toBeDefined();
  expect(names(g)).toEqual(["A", "B", "D"]);
  g.fail({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.at(clarity, "contender").instanceId,
    abilityIndex: 1,
  });
});
it("cannot activate above ten Health", () => {
  const g = fixture(11, "player-one");
  g.fail({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.at(clarity, "contender").instanceId,
    abilityIndex: 1,
  });
});
it("a saved deck choice resumes before the normal draw", () => {
  const g = fixture();
  g.playerTwo.endTurn();
  choose(g, "yes");
  order(g, "B: top of deck");
  const restored = Spec.fromState(structuredClone(g.state));
  order(restored, "A: bottom of deck");
  expect(restored.playerOne.at(b, "hand")).toBeDefined();
  expect(restored.playerOne.handCount()).toBe(1);
});
it("uses the available cards in a short deck", () => {
  const g = fixture(10, "player-one", [a, b]);
  g.playerOne.activate(clarity, 1);
  order(g, "B: top of deck");
  order(g, "A: top of deck");
  expect(g.playerOne.at(b, "hand")).toBeDefined();
  expect(names(g)).toEqual(["A"]);
});
it("the first player's skipped draw step does not trigger Clarity", () => {
  const g = Spec.fromFixture({
    phase: { name: "setup" },
    turnNumber: 0,
    definitions: [a, b, c, d],
    playerOne: { contender: clarity, deck: [a, b, c, d] },
    playerTwo: { deck: [a, b, c, d] },
  });
  g.startGame();
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.state.phase).toEqual({ name: "expansion", step: "resource" });
});
const engage: AcActionCard = {
  ...card("Engage"),
  effects: [{ type: "engage", target: { type: "contender", controller: "friendly" } }],
};
function engagedFixture() {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [a, b, c, d, engage],
    playerOne: { contender: clarity, health: 10, hand: [engage], deck: [a, b, c, d] },
    playerTwo: { deck: [a, b, c, d] },
  });
  g.playerOne.play(engage);
  for (let i = 0; i < 10 && g.state.responseWindow; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
  expect(g.playerOne.at(clarity, "contender").ready).toBe(false);
  return g;
}
it("readies the Contender before offering the draw-step choice", () => {
  const g = engagedFixture();
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.endTurn();
  expect(g.playerOne.at(clarity, "contender").ready).toBe(true);
  expect(g.state.pendingChoices[0].kind).toBe("option");
});
it("the Primary ability can be used while Clarity is engaged", () => {
  const g = engagedFixture();
  g.playerOne.activate(clarity, 1);
  order(g, "A: top of deck");
  order(g, "B: top of deck");
  order(g, "C: top of deck");
  expect(g.playerOne.handCount()).toBe(1);
  expect(g.playerOne.at(clarity, "contender").ready).toBe(false);
});
it("cannot use the Primary ability during Expansion", () => {
  const g = fixture(10);
  g.playerTwo.endTurn();
  choose(g, "no");
  g.fail({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.at(clarity, "contender").instanceId,
    abilityIndex: 1,
  });
});
it("an empty deck still attempts the printed draw and loses the game", () => {
  const g = fixture(10, "player-one", []);
  g.playerOne.activate(clarity, 1);
  expect(g.state.phase).toEqual({ name: "complete", winner: "player-two", reason: "decked" });
});
it("the once-per-turn limit resets on the next turn", () => {
  const g = fixture(10, "player-one");
  g.playerOne.activate(clarity, 1);
  order(g, "A: top of deck");
  order(g, "B: top of deck");
  order(g, "C: top of deck");
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.endTurn();
  choose(g, "no");
  g.playerOne.pass();
  g.playerOne.activate(clarity, 1);
  order(g, "C: top of deck");
  order(g, "D: top of deck");
  expect(g.playerOne.at(c, "hand")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(3);
});

it("deck-choice labels and effect continuations are private to their controller", () => {
  const g = fixture();
  g.playerTwo.endTurn();
  choose(g, "yes");
  expect(projectState(g.state, "player-one").pendingChoices).toHaveLength(1);
  expect(projectState(g.state, "player-two").pendingChoices).toHaveLength(0);
  expect(projectState(g.state, "spectator").pendingChoices).toHaveLength(0);
});
