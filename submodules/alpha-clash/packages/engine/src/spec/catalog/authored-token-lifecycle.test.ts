import { expect, it } from "vite-plus/test";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcEffect,
  AcTokenSpec,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
import { projectState } from "../../projection.ts";
import { getDefinition } from "../../state.ts";
const hero: AcContenderCard = {
  id: "token-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const token: AcTokenSpec = {
  name: "Token",
  cardType: "clash",
  affiliation: "harbinger",
  attack: 1,
  defense: 5,
};
const watcher: AcClashCard = {
  id: "token-watcher",
  name: "Watcher",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 10,
  abilities: [
    {
      kind: "triggered",
      text: "Leave",
      trigger: { event: "leavesPlay" },
      observer: { nameIncludes: "Token", tokenOnly: true },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Send",
      trigger: { event: "sentToOblivion" },
      observer: { nameIncludes: "Token", tokenOnly: true },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
    },
    {
      kind: "triggered",
      text: "Banish",
      trigger: { event: "banished" },
      observer: { nameIncludes: "Token", tokenOnly: true },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 4 }],
    },
  ],
};
function action(id: string, effects: readonly AcEffect[]): AcActionCard {
  return {
    id,
    name: id,
    cardType: "action",
    subtype: "basic",
    colors: [],
    cost: { total: 0 },
    effects,
  };
}
const create = action("create-token", [{ type: "createTokens", amount: 1, token }]);
function game(reply: AcActionCard, creator = create) {
  return Spec.fromFixture({
    definitions: [hero, watcher, creator, reply],
    playerOne: {
      contender: hero,
      health: 20,
      clash: [watcher],
      hand: [creator, reply],
      deck: [creator, creator],
    },
    playerTwo: { contender: hero },
  });
}
function settle(g: Spec) {
  g.resolveTriggerOrder();
  for (let i = 0; i < 32 && g.state.responseWindow && !g.state.pendingChoices.length; i++) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveTriggerOrder();
  }
  g.resolveTriggerOrder();
}
function created(g: Spec, creator = create) {
  g.playerOne.play(creator);
  settle(g);
  const card = Object.values(g.state.cards).find((c) => c.isToken);
  if (!card) throw new Error("Token was not created");
  return card;
}
const chosen = { type: "card", zones: ["clash", "accessory"], chosen: true } as const;
for (const [type, health] of [
  ["sendToOblivion", 23],
  ["banish", 25],
  ["returnToHand", 21],
  ["returnToDeckTop", 21],
] as const) {
  it(`${type}: token ceases to exist, zone events still resolve, and projections exclude it`, () => {
    const reply = action(type, [{ type, target: chosen }]);
    const g = game(reply);
    const card = created(g);
    g.playerOne.play(reply, card);
    settle(g);
    expect(g.state.cards[card.instanceId]).toBeUndefined();
    expect(g.state.retiredTokens[card.instanceId].isToken).toBe(true);
    expect(g.state.deckOrder["player-one"]).not.toContain(card.instanceId);
    expect(g.state.oblivionOrder["player-one"]).not.toContain(card.instanceId);
    expect(g.playerOne.health()).toBe(health);
    for (const viewer of ["player-one", "player-two", "spectator"] as const)
      expect(
        projectState(g.state, viewer).cards.some((c) => c.instanceId === card.instanceId),
      ).toBe(false);
    expect(g.state.moveLog.filter((e) => e.type === "state.tokenCeases")).toHaveLength(1);
  });
}
for (const [type, zone] of [
  ["returnToHand", "hand"],
  ["banish", "banished"],
] as const) {
  it(`${type}: a later instruction in the same effect cannot return the token`, () => {
    const reply = action(`return-${zone}`, [
      { type, target: chosen },
      {
        type: "tutor",
        controller: "friendly",
        target: { type: "card", controller: "friendly", zones: [zone], names: ["Token"] },
        destination: "clash",
        amount: 1,
      },
    ]);
    const g = game(reply);
    const card = created(g);
    const entries = g.state.clashEnteredThisTurn["player-one"];
    g.playerOne.play(reply, card);
    settle(g);
    expect(g.state.cards[card.instanceId]).toBeUndefined();
    expect(g.state.clashEnteredThisTurn["player-one"]).toBe(entries);
    expect(g.state.pendingChoices).toHaveLength(0);
  });
}
it("moving a non-Weapon token between play zones removes it and fires its leave event", () => {
  const reply = action("resource-token", [
    { type: "tutor", controller: "friendly", target: chosen, destination: "resource", amount: 1 },
  ]);
  const g = game(reply);
  const card = created(g);
  g.playerOne.play(reply, card);
  settle(g);
  expect(g.state.cards[card.instanceId]).toBeUndefined();
  expect(g.playerOne.health()).toBe(21);
});
it("Weapon tokens survive attachment and detachment but cease on a send", () => {
  const creator = action("create-weapon-token", [
    {
      type: "createTokens",
      amount: 1,
      token: { name: "Weapon Token", cardType: "accessory", subtype: "weapon" },
    },
  ]);
  const reply = action("send-weapon", [{ type: "sendToOblivion", target: chosen }]);
  const g = game(reply, creator);
  const card = created(g, creator);
  const host = g.playerOne.at(watcher, "clash");
  g.playerOne.attach(card, host);
  settle(g);
  expect(g.state.cards[card.instanceId].zone).toBe("clash");
  expect(g.state.cards[card.instanceId].attachedTo).toBe(host.instanceId);
  g.playerOne.detach(card);
  settle(g);
  expect(g.state.cards[card.instanceId].zone).toBe("accessory");
  expect(g.state.cards[card.instanceId].tokenLeftPlay).toBeUndefined();
  expect(g.playerOne.health()).toBe(20);
  g.playerOne.play(reply, card);
  settle(g);
  expect(g.state.cards[card.instanceId]).toBeUndefined();
  expect(g.playerOne.health()).toBe(23);
});
it("same-name tokens retain the characteristics of their own creation effect", () => {
  const second = action("different-token", [
    { type: "createTokens", amount: 1, token: { ...token, attack: 7, defense: 9 } },
  ]);
  const g = game(second);
  const first = created(g);
  g.playerOne.play(second);
  settle(g);
  const cards = Object.values(g.state.cards).filter((c) => c.isToken);
  expect(cards).toHaveLength(2);
  expect(getDefinition(g.state, first.instanceId)).toMatchObject({ attack: 1, defense: 5 });
  expect(
    getDefinition(g.state, cards.find((c) => c.instanceId !== first.instanceId)!.instanceId),
  ).toMatchObject({ attack: 7, defense: 9 });
});
it("Relic tokens cease after leaving their Accessory Zone", () => {
  const creator = action("create-relic-token", [
    { type: "createTokens", amount: 1, token: { name: "Relic Token", cardType: "accessory" } },
  ]);
  const reply = action("send-relic", [{ type: "sendToOblivion", target: chosen }]);
  const g = game(reply, creator);
  const card = created(g, creator);
  g.playerOne.play(reply, card);
  settle(g);
  expect(g.state.cards[card.instanceId]).toBeUndefined();
  expect(g.playerOne.health()).toBe(23);
});
it("banish observers retain a ceased token's creation keywords through saved Standby", () => {
  const creator = action("create-keyword-token", [
    { type: "createTokens", amount: 1, token: { ...token, keywords: ["superspeed"] } },
  ]);
  const reply = action("banish-keyword-token", [{ type: "banish", target: chosen }]);
  const keywordWatcher: AcClashCard = {
    ...watcher,
    id: "token-keyword-watcher",
    abilities: [
      {
        kind: "triggered",
        text: "Keyword banished",
        trigger: { event: "banished" },
        observer: { tokenOnly: true, keywords: ["superspeed"] },
        effects: [{ type: "gainHealth", controller: "friendly", amount: 6 }],
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [hero, keywordWatcher, creator, reply],
    playerOne: {
      contender: hero,
      health: 20,
      clash: [keywordWatcher],
      hand: [creator, reply],
      deck: [creator],
    },
    playerTwo: { contender: hero },
  });
  const card = created(g, creator);
  expect(getDefinition(g.state, card.instanceId)).toMatchObject({ keywords: ["superspeed"] });
  g.playerOne.play(reply, card);
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.state.cards[card.instanceId]).toBeUndefined();
  expect(saved.playerOne.health()).toBe(26);
  expect(saved.state.pendingBanishedSnapshots).toEqual({});
});
it("lethal damage defeats and removes a token without an explicit send event", () => {
  const reply = action("defeat-token", [
    { type: "dealDamage", target: chosen, amount: 5, damageType: "non-clash" },
  ]);
  const g = game(reply);
  const card = created(g);
  g.playerOne.play(reply, card);
  settle(g);
  expect(g.state.cards[card.instanceId]).toBeUndefined();
  expect(g.state.sentToOblivionThisTurn["player-one"]).toBe(0);
  expect(g.playerOne.health()).toBe(21);
});
it("a Weapon token remains after its host leaves and returns to the Accessory Zone", () => {
  const creator = action("create-host-weapon", [
    {
      type: "createTokens",
      amount: 1,
      token: { name: "Weapon Token", cardType: "accessory", subtype: "weapon" },
    },
  ]);
  const reply = action("send-host", [{ type: "sendToOblivion", target: chosen }]);
  const g = game(reply, creator);
  const card = created(g, creator);
  const host = g.playerOne.at(watcher, "clash");
  g.playerOne.attach(card, host);
  settle(g);
  g.playerOne.play(reply, host);
  settle(g);
  expect(g.state.cards[card.instanceId]).toMatchObject({ zone: "accessory", isToken: true });
  expect(g.state.cards[card.instanceId].attachedTo).toBeUndefined();
  expect(g.state.cards[card.instanceId].tokenLeftPlay).toBeUndefined();
  expect(g.state.retiredTokens[card.instanceId]).toBeUndefined();
});
