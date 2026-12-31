import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const trap = getCard("ac-ac4-086");
const resource: AcActionCard = {
  id: "sacred-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "sacred-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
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
  id: "sacred-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const remove: AcActionCard = {
  ...negate,
  id: "sacred-remove",
  name: "Remove",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["standby"], chosen: true },
    },
  ],
};
function fixture(host = body, resources = [resource, resource, resource], setOnTurn = 1) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [host, resource, negate, remove, ...resources],
    playerOne: { hand: [host, negate, remove, resource], deck: [resource, resource] },
    playerTwo: {
      resource: resources,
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
  const target = g.playerOne.at(host, "standby");
  g.playerTwo.respond(trap, target);
  return target;
}
it("puts the chosen Clash on top without entering or firing Enter", () => {
  const g = fixture();
  const before = [...g.state.deckOrder["player-one"]];
  const target = activate(g);
  settle(g);
  expect(g.zone(target)).toBe("deck");
  expect(g.state.deckOrder["player-one"]).toEqual([target.instanceId, ...before]);
  expect(g.state.clashEnteredThisTurn["player-one"]).toBe(0);
  expect(g.playerOne.handCount()).toBe(3);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
  expect(g.state.standby).toHaveLength(0);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.endTurn();
  g.playerOne.pass();
  expect(g.playerOne.at(body, "hand").instanceId).toBe(target.instanceId);
});
it("returns the Clash even with no card in its owner's deck", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [body, resource],
    playerOne: { hand: [body], deck: [] },
    playerTwo: {
      resource: [resource, resource, resource],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
    },
  });
  const target = activate(g);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toEqual([target.instanceId]);
});
it("Irrefutable enters and fires Enter despite the deck return", () => {
  const host: AcClashCard = { ...body, id: "sacred-irrefutable", keywords: ["irrefutable"] };
  const g = fixture(host);
  activate(g, host);
  settle(g);
  expect(g.playerOne.at(host, "clash")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(4);
  expect(g.state.clashEnteredThisTurn["player-one"]).toBe(1);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
});
it("negating the Trap lets the Clash enter", () => {
  const g = fixture();
  activate(g);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerOne.at(body, "clash")).toBeDefined();
  expect(g.playerOne.handCount()).toBe(3);
  expect(g.playerTwo.at(trap, "oblivion")).toBeDefined();
});
it("a target removed from Standby stays in hand", () => {
  const g = fixture();
  const target = activate(g);
  g.playerOne.respond(remove, target);
  settle(g);
  expect(g.zone(target)).toBe("hand");
  expect(g.state.deckOrder["player-one"]).not.toContain(target.instanceId);
  expect(g.state.clashEnteredThisTurn["player-one"]).toBe(0);
});
it("a saved response retains its selected Standby object", () => {
  const g = fixture();
  const target = activate(g);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.state.cards[target.instanceId].zone).toBe("deck");
  expect(copy.state.deckOrder["player-one"][0]).toBe(target.instanceId);
  expect(g.zone(target)).toBe("standby");
});
it.each(["missing", "Action", "in-play"])("rejects a %s target before payment", (kind) => {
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
          : kind === "Action"
            ? g.playerOne.at(resource, "hand").instanceId
            : g.playerOne.contender().instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("cannot target a Clash that is already in play", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [body, resource],
    playerOne: { hand: [body], clash: [body] },
    playerTwo: {
      resource: [resource, resource, resource],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
    },
  });
  g.playerOne.play(body);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(trap, g.playerOne.at(body, "clash"));
  expect(g.state).toEqual(before);
});
it.each([
  [2, 1],
  [3, 3],
])("rejects %s resources or set turn %s", (count, turn) => {
  const g = fixture(
    body,
    Array.from({ length: count }, () => resource),
    turn,
  );
  g.playerOne.play(body);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(trap, g.playerOne.at(body, "standby"));
  expect(g.state).toEqual(before);
});
it("requires two white resources", () => {
  const green: AcActionCard = { ...resource, id: "sacred-green", colors: ["green"] };
  const g = fixture(body, [resource, green, green]);
  g.playerOne.play(body);
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(trap, g.playerOne.at(body, "standby"));
  expect(g.state).toEqual(before);
});
it("can choose its own Clash below an Action response in Standby", () => {
  const response: AcActionCard = {
    ...resource,
    id: "sacred-response",
    subtype: "quick",
    counterTags: ["counter-play"],
    effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [body, resource, response],
    playerOne: {
      hand: [body],
      resource: [resource, resource, resource],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
    },
    playerTwo: { hand: [response], health: 20 },
  });
  g.playerOne.play(body);
  const target = g.playerOne.at(body, "standby");
  g.playerTwo.respond(response);
  g.playerOne.respond(trap, target);
  settle(g);
  expect(g.zone(target)).toBe("deck");
  expect(g.state.deckOrder["player-one"][0]).toBe(target.instanceId);
  expect(g.playerTwo.health()).toBe(22);
  expect(g.playerOne.at(trap, "oblivion")).toBeDefined();
});
it("the first player can return the second player's incoming Clash", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 4,
    definitions: [body, resource],
    playerOne: {
      resource: [resource, resource, resource],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 3 }],
    },
    playerTwo: { hand: [body], deck: [resource] },
  });
  g.playerTwo.play(body);
  const target = g.playerTwo.at(body, "standby");
  g.playerOne.respond(trap, target);
  settle(g);
  expect(g.zone(target)).toBe("deck");
  expect(g.state.deckOrder["player-two"][0]).toBe(target.instanceId);
  expect(g.state.clashEnteredThisTurn["player-two"]).toBe(0);
});
