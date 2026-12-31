import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
  AcCardDefinition,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const gate = getCard("ac-ac3-079");
const hero: AcContenderCard = {
  id: "gate-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const resource: AcActionCard = {
  id: "gate-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const weapon: AcAccessoryCard = {
  id: "gate-weapon",
  name: "Weapon",
  cardType: "accessory",
  subtype: "weapon",
  colors: ["red"],
  cost: { total: 9 },
  attachCost: { red: 2 },
};
const contenderWeapon: AcAccessoryCard = {
  ...weapon,
  id: "gate-contender-weapon",
  name: "Contender Weapon",
  subtype: "contender-weapon",
};
const relic: AcAccessoryCard = {
  id: "gate-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: ["white"],
  cost: { total: 0 },
};
const trap: AcAccessoryCard = {
  id: "gate-trap",
  name: "Trap",
  cardType: "accessory",
  subtype: "trap",
  counterTags: ["counter-play"],
  colors: ["white"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "gate-body",
  name: "Clash",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 2,
  defense: 20,
};
const negate: AcActionCard = {
  ...resource,
  id: "gate-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
const diminish: AcActionCard = {
  ...negate,
  id: "gate-diminish",
  name: "Diminish",
  effects: [{ type: "diminish", controller: "opponent", amount: 1 }],
};

function game(
  deck: readonly AcCardDefinition[] = [weapon, resource, body],
  portalOpen = false,
  resources = 1,
) {
  return Spec.fromFixture({
    turnNumber: 2,
    portalOpen,
    definitions: [hero, resource, weapon, contenderWeapon, relic, trap, body, negate, diminish],
    playerOne: {
      contender: hero,
      hand: [gate],
      deck,
      resource: Array.from({ length: resources }, () => resource),
    },
    playerTwo: { contender: hero, hand: [negate, diminish], deck: [body, weapon] },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it.each([weapon, contenderWeapon])(
  "Gatekeeping reveals and takes $name without its play or attach cost",
  (top) => {
    const g = game([top, resource, body]);
    const order = [...g.state.deckOrder["player-one"]];
    const card = g.playerOne.play(gate);
    expect(g.state.portalOpen).toBe(false);
    expect(g.zone(g.state.cards[order[0]])).toBe("deck");
    settle(g);
    expect(g.state.portalOpen).toBe(true);
    expect(g.zone(g.state.cards[order[0]])).toBe("hand");
    expect(g.zone(card)).toBe("oblivion");
    expect(g.state.deckOrder["player-one"]).toEqual(order.slice(1));
    expect(g.state.pendingChoices).toHaveLength(0);
    const entries = g.state.moveLog.filter(
      (entry) =>
        entry.type === "effect.look" ||
        entry.type === "effect.reveal" ||
        entry.type === "effect.portal",
    );
    expect(entries.map((entry) => entry.type)).toEqual([
      "effect.portal",
      "effect.look",
      "effect.reveal",
    ]);
    expect(entries[1]).toMatchObject({ public: false, playerId: "player-one" });
    expect(entries[2]).toMatchObject({ public: true });
    expect(entries[2].message).toContain(top.name);
    expect(g.state.deckOrder["player-two"].map((id) => g.state.cards[id].definitionId)).toEqual([
      body.id,
      weapon.id,
    ]);
  },
);
it.each([resource, relic, trap, body])(
  "Gatekeeping moves a non-Weapon $name to Oblivion without revealing it",
  (top) => {
    const g = game([top, weapon, body], true);
    const order = [...g.state.deckOrder["player-one"]];
    g.playerOne.playAndResolve(gate);
    expect(g.state.portalOpen).toBe(false);
    expect(g.zone(g.state.cards[order[0]])).toBe("oblivion");
    expect(g.state.deckOrder["player-one"]).toEqual(order.slice(1));
    expect(g.state.moveLog.filter((entry) => entry.type === "effect.reveal")).toHaveLength(0);
    expect(g.state.moveLog.find((entry) => entry.type === "effect.look")).toMatchObject({
      public: false,
      playerId: "player-one",
    });
    expect(g.state.discardedThisTurn["player-one"]).toBe(0);
    expect(g.state.pendingChoices).toHaveLength(0);
  },
);
it.each([false, true])(
  "An empty deck still activates the Portal from open=%s without drawing or losing",
  (open) => {
    const g = game([], open);
    g.playerOne.playAndResolve(gate);
    expect(g.state.portalOpen).toBe(!open);
    expect(
      g.state.moveLog.filter(
        (entry) => entry.type === "effect.look" || entry.type === "effect.reveal",
      ),
    ).toHaveLength(0);
    expect(g.state.phase.name).not.toBe("complete");
  },
);
it("A response changes which top card Gatekeeping examines", () => {
  const g = game([weapon, relic, body]);
  const order = [...g.state.deckOrder["player-one"]];
  g.playerOne.play(gate);
  g.playerTwo.respond(diminish);
  settle(g);
  expect(g.zone(g.state.cards[order[0]])).toBe("oblivion");
  expect(g.zone(g.state.cards[order[1]])).toBe("oblivion");
  expect(g.state.deckOrder["player-one"]).toEqual(order.slice(2));
  expect(g.state.moveLog.filter((entry) => entry.type === "effect.reveal")).toHaveLength(0);
  expect(g.state.moveLog.find((entry) => entry.type === "effect.look")?.message).toContain(
    relic.name,
  );
});
it("Negating Gatekeeping leaves the Portal and deck unchanged", () => {
  const g = game();
  const order = [...g.state.deckOrder["player-one"]];
  g.playerOne.play(gate);
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.state.portalOpen).toBe(false);
  expect(g.state.deckOrder["player-one"]).toEqual(order);
  expect(
    g.state.moveLog.filter(
      (entry) => entry.type === "effect.look" || entry.type === "effect.reveal",
    ),
  ).toHaveLength(0);
});
it("A saved Standby copy keeps the Portal, deck result and private look log", () => {
  const g = game();
  g.playerOne.play(gate);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.playerOne.at(weapon, "hand")).toBeDefined();
  expect(copy.state.portalOpen).toBe(true);
  expect(g.state.portalOpen).toBe(false);
  expect(g.playerOne.at(weapon, "deck")).toBeDefined();
});
it.each([false, true])(
  "Gatekeeping completes its lookup before the Portal trigger, with lock=%s",
  (locked) => {
    const watcher: AcClashCard = {
      ...body,
      id: "gate-watcher",
      name: "Portal Watcher",
      abilities: [
        {
          kind: "activated",
          text: "Lock the Portal.",
          effects: [{ type: "lockPortal", duration: "endOfTurn" }],
        },
        {
          kind: "triggered",
          text: "When the Portal activates, draw one.",
          trigger: { event: "portalActivated" },
          effects: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    };
    const g = Spec.fromFixture({
      definitions: [hero, weapon, resource, watcher, body],
      playerOne: {
        contender: hero,
        clash: [watcher],
        hand: [gate],
        resource: [resource],
        deck: [weapon, resource, body],
      },
    });
    if (locked) g.playerOne.activate(watcher, 0);
    g.playerOne.playAndResolve(gate);
    expect(g.playerOne.at(weapon, "hand")).toBeDefined();
    expect(g.state.portalOpen).toBe(!locked);
    expect(g.playerOne.handCount()).toBe(locked ? 1 : 2);
    const order = g.state.deckOrder["player-one"].map((id) => g.state.cards[id].definitionId);
    expect(order).toEqual(locked ? [resource.id, body.id] : [body.id]);
  },
);
it("Looking at an empty deck clears an earlier binding instead of moving that earlier card again", () => {
  const repeated: AcActionCard = {
    ...resource,
    id: "gate-repeated-look",
    name: "Repeated Look",
    effects: [
      { type: "lookTopCard", controller: "friendly", binding: "top" },
      {
        type: "tutor",
        controller: "friendly",
        target: { type: "bound", binding: "top" },
        destination: "hand",
      },
      { type: "lookTopCard", controller: "friendly", binding: "top" },
      {
        type: "tutor",
        controller: "friendly",
        target: { type: "bound", binding: "top" },
        destination: "oblivion",
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [resource, weapon, repeated],
    playerOne: { hand: [repeated], deck: [weapon] },
  });
  g.playerOne.playAndResolve(repeated);
  expect(g.playerOne.at(weapon, "hand")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(0);
  expect(g.state.moveLog.filter((entry) => entry.type === "effect.look")).toHaveLength(1);
});
it.each(["cost", "opponent", "clash"])(
  "Gatekeeping rejects %s play without mutation",
  (invalid) => {
    const g = game(undefined, false, invalid === "cost" ? 0 : 1);
    if (invalid === "clash") g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
    const before = structuredClone(g.state);
    if (invalid === "opponent") g.playerTwo.playFail(g.playerOne.at(gate, "hand"));
    else g.playerOne.playFail(gate);
    expect(g.state).toEqual(before);
  },
);
