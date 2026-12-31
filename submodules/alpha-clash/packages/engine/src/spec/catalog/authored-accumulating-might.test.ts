import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const might = getCard("ac-ac4-083");
const resource: AcActionCard = {
  id: "might-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const draw: AcActionCard = {
  ...resource,
  id: "might-draw",
  name: "Draw",
  effects: [{ type: "draw", controller: "friendly", amount: 2 }],
};
const quick: AcActionCard = {
  ...draw,
  id: "might-quick",
  name: "Quick",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const opponentDraw: AcActionCard = {
  ...quick,
  id: "might-opponent-draw",
  name: "Opponent Draw",
  effects: [{ type: "draw", controller: "opponent", amount: 2 }],
};
const body: AcClashCard = {
  id: "might-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 10,
};
const negate: AcActionCard = {
  ...quick,
  id: "might-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
const bounce: AcActionCard = {
  ...quick,
  id: "might-bounce",
  name: "Bounce",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["clash"], chosen: true } }],
};
const add: AcActionCard = {
  ...resource,
  id: "might-add",
  name: "Add",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: { type: "card", controller: "friendly", zones: ["deck"] },
      destination: "hand",
    },
  ],
};
function fixture() {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [resource, draw, quick, opponentDraw, body, negate, bounce, add],
    playerOne: {
      hand: [might, draw, draw, add],
      resource: [resource, resource],
      clash: [body],
      deck: Array.from({ length: 12 }, () => resource),
    },
    playerTwo: {
      hand: [quick, opponentDraw, negate, bounce],
      clash: [body],
      deck: Array.from({ length: 12 }, () => resource),
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function seed(g: Spec) {
  g.playerOne.play(draw);
  settle(g);
}
function play(g: Spec, target = g.playerOne.at(body, "clash")) {
  g.playerOne.play(might, target);
  settle(g);
}
it("zero draws creates a zero bonus", () => {
  const g = fixture();
  play(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(3);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(10);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
});
it("two actual draws produce +2/+2", () => {
  const g = fixture();
  seed(g);
  play(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(5);
  expect(g.playerOne.dfn(g.playerOne.at(body, "clash"))).toBe(12);
  expect(g.state.drawnThisTurn["player-one"]).toBe(2);
});
it("can give the same bonus to an opposing Clash", () => {
  const g = fixture();
  seed(g);
  play(g, g.playerTwo.at(body, "clash"));
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(5);
});
it("draws after resolution do not enlarge the bonus", () => {
  const g = fixture();
  seed(g);
  play(g);
  seed(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(4);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(5);
});
it("opponent draws do not contribute to the caster's bonus", () => {
  const g = fixture();
  g.playerOne.play(might, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(quick);
  settle(g);
  expect(g.state.drawnThisTurn["player-two"]).toBe(2);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(3);
});
it("response draws for the caster do not change its declared value", () => {
  const g = fixture();
  seed(g);
  g.playerOne.play(might, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(opponentDraw);
  settle(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(4);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(5);
});
it("adding a card to hand is not drawing", () => {
  const g = fixture();
  g.playerOne.play(add);
  settle(g);
  play(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(3);
});
it("a saved Standby item keeps its declaration count", () => {
  const g = fixture();
  seed(g);
  g.playerOne.play(might, g.playerOne.at(body, "clash"));
  const copy = Spec.fromState(structuredClone(g.state));
  copy.playerTwo.respond(opponentDraw);
  settle(copy);
  expect(copy.state.drawnThisTurn["player-one"]).toBe(4);
  expect(copy.playerOne.atk(copy.playerOne.at(body, "clash"))).toBe(5);
});
it("negation applies no bonus", () => {
  const g = fixture();
  seed(g);
  g.playerOne.play(might, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(3);
});
it("a target that leaves before resolution receives no bonus", () => {
  const g = fixture();
  seed(g);
  g.playerOne.play(might, g.playerOne.at(body, "clash"));
  g.playerTwo.respond(bounce, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.at(body, "hand").temporaryMods).toHaveLength(0);
});
it("turn end expires the bonus and resets counts before the Expansion draw", () => {
  const g = fixture();
  seed(g);
  play(g);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(3);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
  expect(g.state.drawnThisTurn["player-two"]).toBe(1);
});
it("cannot target a Contender", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.playerOne.playFail(might, g.playerOne.contender());
  expect(g.state).toEqual(before);
});
it("requires a target", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.playerOne.playFail(might);
  expect(g.state).toEqual(before);
});
it("only successful draws count before a failed draw ends the game", () => {
  const g = Spec.fromFixture({
    definitions: [draw, resource],
    playerOne: { hand: [draw], deck: [resource] },
  });
  g.playerOne.play(draw);
  settle(g);
  expect(g.state.drawnThisTurn["player-one"]).toBe(1);
  expect(g.state.phase.name).toBe("complete");
});
it("the second player's prior draws set their own bonus", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 4,
    definitions: [resource, draw, body],
    playerOne: { clash: [body], deck: [resource] },
    playerTwo: {
      hand: [draw, might],
      resource: [resource, resource],
      deck: [resource, resource, resource],
    },
  });
  g.playerTwo.play(draw);
  settle(g);
  g.playerTwo.play(might, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.state.drawnThisTurn["player-two"]).toBe(2);
  expect(g.state.drawnThisTurn["player-one"]).toBe(0);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(5);
});
