import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const trap = getCard("ac-ac4-052");
const resource: AcActionCard = {
  id: "plague-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const other: AcActionCard = { ...resource, id: "plague-other", name: "Other" };
const body: AcClashCard = {
  id: "plague-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 4,
  abilities: [
    {
      kind: "triggered",
      text: "Draw on Enter",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
};
const negate: AcActionCard = {
  ...resource,
  id: "plague-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
function fixture(hand = [resource, other], host = body, count = 3, setOnTurn = 1) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [resource, other, host, negate],
    playerOne: { hand: [host, ...hand], deck: [resource, resource] },
    playerTwo: {
      hand: [resource],
      resource: Array.from({ length: count }, () => resource),
      accessory: [{ card: trap, faceDown: true, setOnTurn }],
      deck: [resource],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function activate(g: Spec, host = body) {
  g.playerOne.play(host);
  g.playerTwo.respond(trap, g.playerOne.at(host, "standby"));
  settle(g);
}
function choose(g: Spec, label: string) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing modal");
  expect(c.playerId).toBe("player-one");
  const o = c.options.find((o) => o.label === label);
  if (!o) throw new Error(`Missing ${label}`);
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: o.id });
  settle(g);
}
function discard(g: Spec, card = resource) {
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "target") throw new Error("Missing discard");
  expect(c.playerId).toBe("player-one");
  g.run({
    type: "resolveChoice",
    playerId: c.playerId,
    choiceId: c.id,
    optionId: g.playerOne.at(card, "hand").instanceId,
  });
  settle(g);
}
it.each([0, 1])("a hand of %s cards cannot offer the two-card payment", (size) => {
  const g = fixture([resource].slice(0, size));
  activate(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(body, "oblivion")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(size);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
});
it("declining sends the Clash without Enter or discard", () => {
  const g = fixture();
  activate(g);
  choose(g, "Do not discard");
  settle(g);
  expect(g.playerOne.at(body, "oblivion")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.state.discardedThisTurn["player-one"]).toBe(0);
  expect(g.state.clashEnteredThisTurn["player-one"]).toBe(0);
});
it("the incoming controller discards two cards and keeps the Enter effect", () => {
  const g = fixture([resource, other, negate]);
  activate(g);
  choose(g, "Discard 2 cards");
  discard(g, other);
  expect(g.playerOne.at(body, "standby")).toBeDefined();
  discard(g, resource);
  settle(g);
  expect(g.playerOne.at(body, "clash")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(2);
  expect(g.playerOne.at(negate, "hand")).toBeDefined();
  expect(g.state.discardedThisTurn["player-one"]).toBe(2);
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
});
it("an exact two-card hand can pay in full", () => {
  const g = fixture();
  activate(g);
  choose(g, "Discard 2 cards");
  discard(g, other);
  settle(g);
  expect(g.playerOne.at(resource, "oblivion")).toBeDefined();
  expect(g.playerOne.at(body, "clash")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(1);
});
it("an opponent cannot answer the controller's choice", () => {
  const g = fixture();
  activate(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  expect(
    g.fail({ type: "resolveChoice", playerId: "player-two", choiceId: c.id, optionId: "0" }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("a saved offer retains its controller and incoming play", () => {
  const g = fixture();
  activate(g);
  const copy = Spec.fromState(structuredClone(g.state));
  choose(copy, "Do not discard");
  expect(copy.playerOne.at(body, "oblivion")).toBeDefined();
  expect(g.playerOne.at(body, "standby")).toBeDefined();
});
it("a saved partial payment resumes the second discard before entry", () => {
  const g = fixture([resource, other, negate]);
  activate(g);
  choose(g, "Discard 2 cards");
  discard(g, other);
  const copy = Spec.fromState(structuredClone(g.state));
  discard(copy, resource);
  settle(copy);
  expect(copy.playerOne.at(body, "clash")).toBeDefined();
  expect(copy.state.discardedThisTurn["player-one"]).toBe(2);
  expect(g.playerOne.at(body, "standby")).toBeDefined();
});
it("negating the Trap offers no discard and the Clash enters", () => {
  const g = fixture([resource, other, negate]);
  g.playerOne.play(body);
  g.playerTwo.respond(trap, g.playerOne.at(body, "standby"));
  g.playerOne.respond(negate);
  settle(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(body, "clash")).toBeDefined();
  expect(g.state.discardedThisTurn["player-one"]).toBe(0);
});
it("Irrefutable prevents the replacement send", () => {
  const host: AcClashCard = { ...body, id: "plague-irrefutable", keywords: ["irrefutable"] };
  const g = fixture([], host);
  activate(g, host);
  expect(g.playerOne.at(host, "clash")).toBeDefined();
});
it.each(["missing", "non-Clash", "in-play"])("rejects a %s target before payment", (kind) => {
  const g = fixture();
  g.playerOne.play(body);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(trap, "accessory").instanceId,
      targetId:
        kind === "missing"
          ? undefined
          : kind === "non-Clash"
            ? g.playerTwo.at(resource, "hand").instanceId
            : g.playerOne.contender().instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("cannot answer an Action play", () => {
  const g = fixture();
  g.playerOne.play(resource);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(trap, "accessory").instanceId,
      targetId: g.playerOne.at(resource, "standby").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each([
  [2, 1],
  [3, 3],
])("rejects resources %s or current set turn %s", (count, turn) => {
  const g = fixture(undefined, body, count, turn);
  g.playerOne.play(body);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(trap, g.playerOne.at(body, "standby"));
  expect(g.state).toEqual(before);
});
it("the first player offers the attacking second player's payment", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 4,
    definitions: [body, resource, other],
    playerOne: {
      resource: [resource, resource, resource],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 3 }],
    },
    playerTwo: { hand: [body, resource, other], deck: [resource] },
  });
  g.playerTwo.play(body);
  g.playerOne.respond(trap, g.playerTwo.at(body, "standby"));
  settle(g);
  const c = g.state.pendingChoices[0];
  if (!c || c.kind !== "modal") throw new Error("Missing payment");
  expect(c.playerId).toBe("player-two");
  const option = c.options.find((o) => o.label === "Discard 2 cards");
  if (!option) throw new Error("Missing discard");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: option.id });
  const discardChoice = g.state.pendingChoices[0];
  if (!discardChoice || discardChoice.kind !== "target") throw new Error("Missing discard cards");
  g.run({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: discardChoice.id,
    optionId: g.playerTwo.at(other, "hand").instanceId,
  });
  settle(g);
  expect(g.playerTwo.at(body, "clash")).toBeDefined();
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.state.discardedThisTurn["player-two"]).toBe(2);
  expect(g.playerOne.at(trap, "oblivion")).toBeDefined();
});
it("requires two green resources even with three total resources", () => {
  const red: AcActionCard = { ...resource, id: "plague-red", colors: ["red"] };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [body, resource, red],
    playerOne: { hand: [body] },
    playerTwo: {
      resource: [resource, red, red],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
    },
  });
  g.playerOne.play(body);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(trap, g.playerOne.at(body, "standby"));
  expect(g.state).toEqual(before);
});
