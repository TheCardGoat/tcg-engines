import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard, AcEffect } from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../index.ts";
import { Spec } from "../../testing/index.ts";
const armor = getCard("ac-ac2-040"),
  convergence = getCard("ac-ac2-068");
const hero: AcContenderCard = {
  id: "armor-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "armor-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 8,
};
const conquest: AcClashCard = { ...body, id: "armor-conquest", name: "Conquest, Helper" };
const green: AcActionCard = {
  id: "armor-green",
  name: "Green",
  cardType: "action",
  subtype: "basic",
  colors: ["green"],
  cost: { total: 0 },
  effects: [],
};
const white: AcActionCard = { ...green, id: "armor-white", name: "White", colors: ["white"] };
const chosen = { type: "card", chosen: true, zones: ["clash", "accessory", "oblivion"] } as const;
function action(id: string, effects: readonly AcEffect[]): AcActionCard {
  return { ...green, id, name: id, effects };
}
const send = action("armor-send", [{ type: "sendToOblivion", target: chosen }]);
const bounce = action("armor-bounce", [{ type: "returnToHand", target: chosen }]);
const banish = action("armor-banish", [{ type: "banish", target: chosen }]);
const deck = action("armor-deck", [{ type: "returnToDeckTop", target: chosen }]);
const engage = action("armor-engage", [{ type: "engage", target: chosen }]);
const steal = action("armor-steal", [{ type: "takeControl", target: chosen }]);
const suppress = action("armor-suppress", [{ type: "suppressAbilities", target: chosen }]);
const lethal = action("armor-lethal", [
  { type: "dealDamage", target: chosen, amount: 8, damageType: "non-clash" },
]);
const recover = action("armor-recover", [
  {
    type: "tutor",
    controller: "friendly",
    target: { type: "card", zones: ["oblivion"], cardTypes: ["accessory"], chosen: true },
    destination: "accessoryZone",
  },
]);
const tokens = action("armor-tokens", [
  {
    type: "createTokens",
    amount: 3,
    token: {
      name: "Nanoshield",
      cardType: "accessory",
      subtype: "weapon",
      colors: ["red"],
      attachCost: { red: 1 },
      keywords: ["exclusive"],
    },
  },
]);
function fixture(card = armor, resource = card === armor ? green : white, open = false, count = 3) {
  return Spec.fromFixture({
    turnNumber: 3,
    portalOpen: open,
    definitions: [
      hero,
      body,
      conquest,
      green,
      white,
      send,
      bounce,
      banish,
      deck,
      engage,
      steal,
      suppress,
      lethal,
      recover,
      tokens,
    ],
    playerOne: {
      contender: hero,
      clash: [body, conquest],
      accessory: [card],
      hand: [
        card,
        send,
        bounce,
        banish,
        deck,
        engage,
        steal,
        suppress,
        lethal,
        recover,
        recover,
        tokens,
        tokens,
      ],
      resource: Array.from({ length: count }, () => resource),
      deck: [white, white],
    },
    playerTwo: {
      contender: hero,
      clash: [body],
      hand: [card],
      oblivion: [card],
      resource: [white, white],
      deck: [white, white],
    },
  });
}
function settle(g: Spec) {
  for (let i = 0; i < 30 && g.state.responseWindow && !g.state.pendingChoices.length; i++)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function ready(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === "player-one" && c.zone === "resource" && c.ready,
  ).length;
}
it.each([armor, convergence])("$name pays its colored attach and detach cost", (card) => {
  const g = fixture(card);
  const weapon = g.playerOne.at(card, "accessory");
  g.playerOne.attach(weapon, g.playerOne.at(body, "clash"));
  expect(ready(g)).toBe(2);
  g.playerOne.detach(weapon);
  expect(ready(g)).toBe(1);
  expect(g.zone(weapon)).toBe("accessory");
});
it.each([armor, convergence])(
  "$name rejects an incorrect attach color without mutation",
  (card) => {
    const g = fixture(card, card === armor ? white : green);
    const before = structuredClone(g.state);
    expect(
      g.fail({
        type: "attachWeapon",
        playerId: "player-one",
        weaponId: g.playerOne.at(card, "accessory").instanceId,
        targetId: g.playerOne.at(body, "clash").instanceId,
      }),
    ).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it.each([send, bounce])("Armor prevents $name from moving its attached host", (effect) => {
  const g = fixture();
  const host = g.playerOne.at(body, "clash");
  g.playerOne.attach(armor, host);
  g.playerOne.playAndResolve(effect, host);
  expect(g.zone(host)).toBe("clash");
  expect(g.playerOne.at(armor, "clash").attachedTo).toBe(host.instanceId);
});
it.each([banish, deck])(
  "Armor permits $name because its protection names only Oblivion and the controller's hand",
  (effect) => {
    const g = fixture();
    const host = g.playerOne.at(body, "clash");
    g.playerOne.attach(armor, host);
    g.playerOne.playAndResolve(effect, host);
    expect(g.zone(host)).toBe(effect === banish ? "banished" : "deck");
    expect(g.playerOne.at(armor, "accessory").attachedTo).toBeUndefined();
  },
);
it("Armor permits lethal damage to defeat the host", () => {
  const g = fixture();
  const host = g.playerOne.at(body, "clash");
  g.playerOne.attach(armor, host);
  g.playerOne.playAndResolve(lethal, host);
  expect(g.zone(host)).toBe("oblivion");
  expect(g.playerOne.at(armor, "accessory").zone).toBe("accessory");
});
it("Armor does not prevent its own removal", () => {
  const g = fixture();
  const host = g.playerOne.at(body, "clash");
  const weapon = g.playerOne.at(armor, "accessory");
  g.playerOne.attach(weapon, host);
  g.playerOne.playAndResolve(send, weapon);
  expect(g.zone(weapon)).toBe("oblivion");
  g.playerOne.playAndResolve(bounce, host);
  expect(g.zone(host)).toBe("hand");
});
it("Armor's your-hand protection permits returning a borrowed host to its owner's hand", () => {
  const g = fixture();
  const host = g.playerTwo.at(body, "clash");
  g.playerOne.playAndResolve(steal, host);
  g.playerOne.attach(armor, host);
  g.playerOne.playAndResolve(bounce, host);
  expect(g.zone(host)).toBe("hand");
  expect(g.state.cards[host.instanceId].owner).toBe("player-two");
});
it("Convergence grants the attached host one attack and Breakthrough", () => {
  const g = fixture(convergence);
  const host = g.playerOne.at(body, "clash");
  g.playerOne.attach(convergence, host);
  expect(g.playerOne.atk(host)).toBe(3);
  expect(effectiveKeywords(g.state, host.instanceId)).toContain("breakthrough");
  g.playerOne.detach(convergence);
  expect(g.playerOne.atk(host)).toBe(2);
  expect(effectiveKeywords(g.state, host.instanceId)).not.toContain("breakthrough");
});
it.each([false, true])(
  "Convergence readies the attached host at its own turn end with Portal open=%s",
  (open) => {
    const g = fixture(convergence, white, open);
    const host = g.playerOne.at(body, "clash");
    g.playerOne.attach(convergence, host);
    g.playerOne.playAndResolve(engage, host);
    expect(g.state.cards[host.instanceId].ready).toBe(false);
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.cards[host.instanceId].ready).toBe(open);
  },
);
it("unattached Convergence does not ready itself when the Portal is open", () => {
  const g = fixture(convergence, white, true);
  const weapon = g.playerOne.at(convergence, "accessory");
  g.playerOne.playAndResolve(engage, weapon);
  g.playerOne.endTurn();
  settle(g);
  expect(g.state.cards[weapon.instanceId].ready).toBe(false);
});
it("Convergence's unattached Conquest aura applies only during the opposing turn", () => {
  const g = fixture(convergence);
  const selected = g.playerOne.at(conquest, "clash");
  expect(g.playerOne.atk(selected)).toBe(2);
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.pass();
  expect(g.playerOne.atk(selected)).toBe(3);
  expect(g.playerOne.atk(body)).toBe(2);
  expect(g.playerTwo.atk(body)).toBe(2);
  g.playerTwo.endTurn();
  settle(g);
  g.playerOne.pass();
  expect(g.playerOne.atk(selected)).toBe(2);
});
it("a second Convergence rejects before resources are spent", () => {
  const g = fixture(convergence);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(convergence)).toContain("Exclusive");
  expect(g.state).toEqual(before);
});

it("a face-down Exclusive Ambush card prevents setting another copy", () => {
  const ambush: AcClashCard = {
    ...body,
    id: "armor-exclusive-set",
    name: "Exclusive Set",
    keywords: ["ambush", "exclusive"],
    ambushCost: { default: { total: 0 } },
  };
  const g = Spec.fromFixture({
    definitions: [hero, ambush],
    playerOne: { contender: hero, hand: [ambush, ambush] },
    playerTwo: { contender: hero },
  });
  g.playerOne.set(ambush);
  const before = structuredClone(g.state);
  expect(g.playerOne.setFail(ambush)).toContain("Exclusive");
  expect(g.state).toEqual(before);
});
it("suppression does not disable printed Exclusive", () => {
  const g = fixture(convergence);
  g.playerOne.playAndResolve(suppress, g.playerOne.at(convergence, "accessory"));
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(convergence)).toContain("Exclusive");
  expect(g.state).toEqual(before);
});
it("moving the first Convergence out of play releases the name restriction", () => {
  const g = fixture(convergence);
  const first = g.playerOne.at(convergence, "accessory");
  g.playerOne.playAndResolve(send, first);
  g.playerOne.playAndResolve(convergence);
  expect(g.playerOne.at(convergence, "accessory").zone).toBe("accessory");
});
it("effect-based Accessory entry checks the receiving controller's Exclusive copies", () => {
  const g = fixture(convergence);
  const foreign = g.playerTwo.at(convergence, "oblivion");
  g.playerOne.playAndResolve(recover, foreign);
  expect(g.zone(foreign)).toBe("oblivion");
  g.playerOne.playAndResolve(send, g.playerOne.at(convergence, "accessory"));
  g.playerOne.playAndResolve(recover, foreign);
  expect(g.state.cards[foreign.instanceId]).toMatchObject({
    zone: "accessory",
    owner: "player-two",
    controller: "player-one",
  });
});
it("Exclusive accessory tokens are created once and log the actual count", () => {
  const g = fixture();
  g.playerOne.playAndResolve(tokens);
  expect(
    Object.values(g.state.cards).filter((c) => c.isToken && c.zone === "accessory"),
  ).toHaveLength(1);
  expect(g.state.moveLog.some((l) => l.message === "1 Nanoshield token enters play.")).toBe(true);
  g.playerOne.playAndResolve(tokens);
  expect(
    Object.values(g.state.cards).filter((c) => c.isToken && c.zone === "accessory"),
  ).toHaveLength(1);
  expect(g.state.moveLog.some((l) => l.message === "0 Nanoshield tokens enter play.")).toBe(true);
});

it("Armor does not prevent Necrotic from sending its host after nonlethal clash damage", () => {
  const necrotic: AcClashCard = {
    ...body,
    id: "armor-necrotic",
    keywords: ["necrotic"],
    attack: 1,
    defense: 10,
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, body, necrotic, green, white, engage],
    playerOne: {
      contender: hero,
      clash: [body],
      accessory: [armor],
      hand: [engage],
      resource: [green],
      deck: [white],
    },
    playerTwo: { contender: hero, clash: [necrotic], deck: [white] },
  });
  const host = g.playerOne.at(body, "clash");
  g.playerOne.attach(armor, host);
  g.playerOne.playAndResolve(engage, host);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.attack(necrotic, host);
  g.clashToDamage();
  expect(g.zone(host)).toBe("oblivion");
  expect(g.playerOne.at(armor, "accessory").zone).toBe("accessory");
});
it("a face-down Exclusive Ambush card still prevents a same-name play", () => {
  const ambush: AcClashCard = {
    ...body,
    id: "armor-exclusive-ambush",
    name: "Exclusive Ambush",
    keywords: ["ambush", "exclusive"],
    ambushCost: { default: { total: 0 } },
  };
  const g = Spec.fromFixture({
    definitions: [hero, ambush],
    playerOne: { contender: hero, hand: [ambush, ambush] },
    playerTwo: { contender: hero },
  });
  const first = g.playerOne.set(ambush);
  expect(g.state.cards[first.instanceId].faceDown).toBe(true);
  const before = structuredClone(g.state);
  expect(g.playerOne.playFail(ambush)).toContain("Exclusive");
  expect(g.state).toEqual(before);
});

it("Exclusive prevents taking control of another same-name accessory", () => {
  const g = Spec.fromFixture({
    definitions: [hero, steal, send],
    playerOne: { contender: hero, accessory: [convergence], hand: [steal, send, steal] },
    playerTwo: { contender: hero, accessory: [convergence] },
  });
  const own = g.playerOne.at(convergence, "accessory");
  const opposing = g.playerTwo.at(convergence, "accessory");
  g.playerOne.playAndResolve(steal, opposing);
  expect(g.state.cards[opposing.instanceId].controller).toBe("player-two");
  g.playerOne.playAndResolve(send, own);
  g.playerOne.playAndResolve(steal, opposing);
  expect(g.state.cards[opposing.instanceId].controller).toBe("player-one");
});

it("an Exclusive Ambush response does not conflict with itself", () => {
  const ambush: AcClashCard = {
    ...body,
    id: "armor-exclusive-response",
    name: "Exclusive Response",
    keywords: ["ambush", "exclusive"],
    counterTags: ["counter-play"],
    ambushCost: { default: { total: 0 } },
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, ambush, green, white],
    playerOne: { contender: hero, hand: [ambush], deck: [white] },
    playerTwo: { contender: hero, hand: [green], deck: [white] },
  });
  const set = g.playerOne.set(ambush);
  g.playerOne.endTurn();
  g.playerTwo.pass();
  g.playerTwo.play(green);
  g.playerOne.respond(set);
  settle(g);
  expect(g.zone(set)).toBe("clash");
});
