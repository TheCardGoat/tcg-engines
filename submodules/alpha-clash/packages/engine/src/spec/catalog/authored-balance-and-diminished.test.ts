import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcAccessoryCard, AcActionCard, AcClashCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const balance = getCard("ac-ac4-106"),
  diminished = getCard("ac-ac4-107");
const resource: AcActionCard = {
  id: "bd-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "bd-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 3 },
  attack: 2,
  defense: 10,
  abilities: [{ kind: "static", text: "Three Weapons", clashWeaponLimit: 3 }],
};
const other: AcClashCard = { ...body, id: "bd-other", name: "Other" };
const weapon: AcAccessoryCard = {
  id: "bd-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
  abilities: [{ kind: "static", text: "+1 ATK", statMod: { target: { type: "self" }, attack: 1 } }],
};
const quick: AcActionCard = {
  ...resource,
  id: "bd-quick",
  subtype: "quick",
  counterTags: ["counter-play"],
};
const negate: AcActionCard = { ...quick, id: "bd-negate", effects: [{ type: "negate" }] };
const trapNegate: AcActionCard = { ...negate, id: "bd-trap-negate", counterTags: ["counter-trap"] };
const remove: AcActionCard = {
  ...trapNegate,
  id: "bd-remove",
  effects: [{ type: "returnToHand", target: { type: "card", zones: ["standby"], chosen: true } }],
};
const discount: AcClashCard = { ...body, id: "bd-discount", selfCostReduction: { amount: 2 } };
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function dGame(
  host = body,
  deck = [resource, weapon, other, resource, weapon],
  resources = [resource, resource],
  turn = 1,
) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [resource, host, body, weapon, other, trapNegate, remove, ...resources, ...deck],
    playerOne: {
      health: 25,
      hand: [host, resource, trapNegate, remove],
      resource: Array.from({ length: 6 }, () => resource),
      deck,
    },
    playerTwo: {
      resource: resources,
      deck: [weapon, other, resource, weapon],
      accessory: [{ card: diminished, faceDown: true, setOnTurn: turn }],
    },
  });
}
function dRespond(g: Spec, target = "player-one") {
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(diminished, "accessory").instanceId,
    targetId: target,
  });
}
it("Diminished puts the top three cards of the target player's deck into Oblivion", () => {
  const g = dGame();
  const deck = [...g.state.deckOrder["player-one"]];
  g.playerOne.play(body);
  dRespond(g);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toEqual(deck.slice(3));
  for (const id of deck.slice(0, 3)) expect(g.state.cards[id].zone).toBe("oblivion");
  expect(g.playerOne.at(body, "clash")).toBeDefined();
  expect(g.playerTwo.at(diminished, "oblivion")).toBeDefined();
});
it("Diminished can target its caster", () => {
  const g = dGame();
  const deck = [...g.state.deckOrder["player-two"]];
  const original = [...g.state.deckOrder["player-one"]];
  g.playerOne.play(body);
  dRespond(g, "player-two");
  settle(g);
  expect(g.state.deckOrder["player-two"]).toEqual(deck.slice(3));
  expect(g.state.deckOrder["player-one"]).toEqual(original);
});
it("Diminished uses initial cost despite a resource discount", () => {
  const g = dGame(discount);
  const deck = [...g.state.deckOrder["player-one"]];
  g.playerOne.play(discount);
  dRespond(g);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toEqual(deck.slice(3));
});
it("Diminished includes the declared X in the incoming cost", () => {
  const host: AcClashCard = { ...body, id: "bd-x", cost: { total: 1, x: true } };
  const g = dGame(host);
  const deck = [...g.state.deckOrder["player-one"]];
  g.playerOne.play(host, undefined, 3);
  dRespond(g);
  expect(g.state.standby.at(-1)?.answeredPlayInitialCost).toBe(4);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toEqual(deck.slice(4));
});
it("Diminished keeps its captured cost when the incoming Clash leaves Standby", () => {
  const g = dGame();
  const deck = [...g.state.deckOrder["player-one"]];
  g.playerOne.play(body);
  const incoming = g.playerOne.at(body, "standby");
  dRespond(g);
  g.playerOne.respond(remove, incoming);
  settle(g);
  expect(g.zone(incoming)).toBe("hand");
  expect(g.state.deckOrder["player-one"]).toEqual(deck.slice(3));
});
it.each([{ deck: [] }, { deck: [weapon] }])(
  "Diminished acts on as many cards as remain",
  ({ deck }) => {
    const g = dGame(body, deck);
    g.playerOne.play(body);
    dRespond(g);
    settle(g);
    expect(g.state.deckOrder["player-one"]).toEqual([]);
    expect(g.state.phase.name).not.toBe("complete");
  },
);
it("a zero-cost Clash causes zero Diminish", () => {
  const host: AcClashCard = { ...body, id: "bd-zero", cost: { total: 0 } };
  const g = dGame(host);
  const deck = [...g.state.deckOrder["player-one"]];
  g.playerOne.play(host);
  dRespond(g);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
});
it("negating Diminished does not affect the incoming Clash or deck", () => {
  const g = dGame();
  const deck = [...g.state.deckOrder["player-one"]];
  g.playerOne.play(body);
  dRespond(g);
  g.playerOne.respond(trapNegate);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toEqual(deck);
  expect(g.playerOne.at(body, "clash")).toBeDefined();
});
it("a saved Diminished response retains its player and captured cost", () => {
  const g = dGame();
  const deck = [...g.state.deckOrder["player-two"]];
  g.playerOne.play(body);
  dRespond(g, "player-two");
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.state.deckOrder["player-two"]).toEqual(deck.slice(3));
  expect(g.state.deckOrder["player-two"]).toEqual(deck);
});
it("Diminished rejects an Action play before payment", () => {
  const g = dGame();
  g.playerOne.play(resource);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(diminished, "accessory").instanceId,
      targetId: "player-one",
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each(["missing", "card"])("Diminished rejects a %s player target", (kind) => {
  const g = dGame();
  g.playerOne.play(body);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(diminished, "accessory").instanceId,
      targetId: kind === "missing" ? undefined : g.playerOne.at(body, "standby").instanceId,
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it.each([
  [1, 1],
  [2, 3],
])("Diminished rejects %s resources or set turn %s", (count, turn) => {
  const g = dGame(
    body,
    undefined,
    Array.from({ length: count }, () => resource),
    turn,
  );
  g.playerOne.play(body);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(diminished, "accessory").instanceId,
      targetId: "player-one",
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
function bGame(count = 3) {
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [body, other, weapon, resource, negate],
    playerOne: {
      clash: [body, other],
      accessory: Array.from({ length: count }, () => weapon),
      hand: [negate],
    },
    playerTwo: {
      hand: [balance],
      resource: [resource, resource],
      accessory: [weapon],
      clash: [body],
    },
  });
}
function bAttach(g: Spec) {
  for (const w of Object.values(g.state.cards).filter(
    (c) => c.controller === "player-one" && c.zone === "accessory",
  )) {
    g.playerOne.attach(w, g.playerOne.at(body, "clash"));
    settle(g);
  }
}
it.each([0, 1, 3])(
  "Balance of Power unattaches all %s Weapons without moving the host",
  (count) => {
    const g = bGame(count);
    bAttach(g);
    const host = g.playerOne.at(body, "clash");
    const weapons = Object.values(g.state.cards).filter((c) => c.attachedTo === host.instanceId);
    expect(g.playerOne.atk(host)).toBe(2 + count);
    g.playerOne.attack(host, g.playerTwo.contender());
    g.playerTwo.respond(balance, host);
    settle(g);
    expect(g.zone(host)).toBe("clash");
    expect(g.playerOne.atk(host)).toBe(2);
    for (const w of weapons) {
      expect(g.zone(w)).toBe("accessory");
      expect(g.state.cards[w.instanceId].attachedTo).toBeUndefined();
    }
    expect(g.playerTwo.at(weapon, "accessory")).toBeDefined();
    expect(g.playerTwo.at(balance, "oblivion")).toBeDefined();
  },
);
it("Balance of Power does not target attached Weapons with Safeguard", () => {
  const guarded: AcAccessoryCard = { ...weapon, id: "bd-guarded", keywords: ["safeguard"] };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [body, guarded, resource],
    playerOne: { clash: [body], accessory: [guarded] },
    playerTwo: { hand: [balance], resource: [resource, resource] },
  });
  g.playerOne.attach(guarded, body);
  settle(g);
  g.playerOne.attack(body, g.playerTwo.contender());
  g.playerTwo.respond(balance, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.playerOne.at(guarded, "accessory")).toBeDefined();
});
it("Balance of Power rejects a different nonattacking Clash", () => {
  const g = bGame();
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(balance, g.playerOne.at(other, "clash"));
  expect(g.state).toEqual(before);
});
it("Balance of Power rejects an attacking Contender", () => {
  const g = bGame();
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(balance, g.playerOne.contender());
  expect(g.state).toEqual(before);
});
it("negating Balance of Power leaves the Weapons attached", () => {
  const g = bGame();
  bAttach(g);
  const host = g.playerOne.at(body, "clash");
  g.playerOne.attack(host, g.playerTwo.contender());
  g.playerTwo.respond(balance, host);
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerOne.atk(host)).toBe(5);
  expect(Object.values(g.state.cards).filter((c) => c.attachedTo === host.instanceId)).toHaveLength(
    3,
  );
});
it("saved Balance of Power resolves against the same attacking host", () => {
  const g = bGame();
  bAttach(g);
  const host = g.playerOne.at(body, "clash");
  g.playerOne.attack(host, g.playerTwo.contender());
  g.playerTwo.respond(balance, host);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.playerOne.atk(copy.state.cards[host.instanceId])).toBe(2);
  expect(g.playerOne.atk(host)).toBe(5);
});
it("Diminished requires two blue resources", () => {
  const red: AcActionCard = { ...resource, id: "bd-red", colors: ["red"] };
  const g = dGame(body, undefined, [resource, red]);
  g.playerOne.play(body);
  const before = structuredClone(g.state);
  expect(
    g.fail({
      type: "respond",
      playerId: "player-two",
      cardId: g.playerTwo.at(diminished, "accessory").instanceId,
      targetId: "player-one",
    }),
  ).toBeTruthy();
  expect(g.state).toEqual(before);
});
it("Diminished's Diminish event still fires the diminished card's trigger", () => {
  const discover: AcClashCard = {
    ...other,
    id: "bd-discover",
    abilities: [
      {
        kind: "triggered",
        text: "Diminish probe",
        trigger: { event: "diminished" },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 5 }],
      },
    ],
  };
  const g = dGame(body, [discover, resource, resource, weapon]);
  const health = g.playerOne.health();
  g.playerOne.play(body);
  dRespond(g);
  settle(g);
  expect(g.playerOne.health()).toBe(health + 5);
  expect(g.playerOne.at(discover, "oblivion")).toBeDefined();
});
it("the first player can activate Diminished against the second player's play", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 4,
    definitions: [body, resource, weapon],
    playerOne: {
      resource: [resource, resource],
      accessory: [{ card: diminished, faceDown: true, setOnTurn: 3 }],
    },
    playerTwo: {
      hand: [body],
      resource: [resource, resource, resource],
      deck: [weapon, resource, weapon, resource],
    },
  });
  const deck = [...g.state.deckOrder["player-two"]];
  g.playerTwo.play(body);
  g.run({
    type: "respond",
    playerId: "player-one",
    cardId: g.playerOne.at(diminished, "accessory").instanceId,
    targetId: "player-two",
  });
  settle(g);
  expect(g.state.deckOrder["player-two"]).toEqual(deck.slice(3));
  expect(g.playerTwo.at(body, "clash")).toBeDefined();
});
it("Balance of Power cannot target a host with Safeguard", () => {
  const host: AcClashCard = { ...body, id: "bd-safe", keywords: ["safeguard"] };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [host, resource],
    playerOne: { clash: [host] },
    playerTwo: { hand: [balance], resource: [resource, resource] },
  });
  g.playerOne.attack(host, g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(balance, g.playerOne.at(host, "clash"));
  expect(g.state).toEqual(before);
});
it("Balance of Power requires its attacking Clash target", () => {
  const g = bGame();
  g.playerOne.attack(g.playerOne.at(body, "clash"), g.playerTwo.contender());
  const before = structuredClone(g.state);
  g.playerTwo.respondFail(balance);
  expect(g.state).toEqual(before);
});
it("the first player can use Balance of Power against the second player's attack", () => {
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    turnNumber: 4,
    definitions: [body, weapon, resource],
    playerOne: { hand: [balance], resource: [resource, resource] },
    playerTwo: { clash: [body], accessory: [weapon] },
  });
  g.playerTwo.attach(weapon, body);
  settle(g);
  const host = g.playerTwo.at(body, "clash");
  g.playerTwo.attack(host, g.playerOne.contender());
  g.playerOne.respond(balance, host);
  settle(g);
  expect(g.playerTwo.at(weapon, "accessory")).toBeDefined();
  expect(g.playerTwo.atk(host)).toBe(2);
});
