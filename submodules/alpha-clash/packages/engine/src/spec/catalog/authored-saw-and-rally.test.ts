import { red, white } from "../nexus-helpers.ts";
import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const saw = getCard("ac-ac2-065"),
  rally = getCard("ac-ac2-114");
const hero: AcContenderCard = {
  id: "saw-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const resource: AcActionCard = {
  id: "saw-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "saw-body",
  name: "Entering Clash",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 5,
  defense: 5,
  abilities: [
    {
      kind: "triggered",
      text: "Enter: Draw",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Enter: +1/+1",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "modifyStats",
          target: { type: "self" },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Attack: Draw",
      trigger: { event: "attackDeclared" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "static",
      text: "Self +1 attack",
      statMod: { target: { type: "self" }, attack: 1, defense: 0 },
    },
  ],
};
const plain: AcClashCard = { ...body, id: "saw-plain", name: "Plain Clash", abilities: [] };
const awe: AcClashCard = {
  ...plain,
  id: "saw-awe",
  name: "Awe Clash",
  keywords: ["awe-factor", "irrefutable"],
  keywordValues: { "awe-factor": 2 },
};
const bounce: AcActionCard = {
  ...resource,
  id: "saw-bounce",
  name: "Bounce",
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
    },
  ],
};
const negate: AcActionCard = {
  ...resource,
  id: "saw-negate",
  name: "Negate Trap",
  subtype: "quick",
  counterTags: ["counter-trap"],
  effects: [{ type: "negate" }],
};
const removeIncoming: AcActionCard = {
  ...negate,
  id: "saw-remove-incoming",
  name: "Remove Incoming Clash",
  effects: [
    {
      type: "banish",
      target: { type: "card", cardTypes: ["clash"], zones: ["standby"], chosen: true },
    },
  ],
};
const removeTrap: AcActionCard = {
  ...negate,
  id: "saw-remove-trap",
  name: "Remove Physical Trap",
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", cardTypes: ["accessory"], zones: ["accessory"], chosen: true },
    },
  ],
};
function game(entering = body, setOnTurn = 1, resources = 3) {
  return Spec.fromFixture({
    turnNumber: 2,
    definitions: [hero, resource, body, plain, awe, bounce, negate, removeIncoming, removeTrap],
    playerOne: {
      contender: hero,
      hand: [entering, bounce, negate, resource, removeIncoming, removeTrap],
      clash: [plain],
      deck: [resource, resource, resource],
    },
    playerTwo: {
      contender: hero,
      accessory: [
        { card: saw, faceDown: true, setOnTurn },
        { card: rally, faceDown: true, setOnTurn },
      ],
      clash: [plain],
      resource: Array.from({ length: resources }, (_, i) => (i === 0 ? red : white)),
      deck: [resource, resource, resource],
    },
  });
}
function settle(g: Spec) {
  g.resolveTriggerOrder();
  while (g.state.responseWindow && !g.state.pendingChoices.length) {
    g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.resolveTriggerOrder();
  }
  g.resolveTriggerOrder();
}
function answerSaw(g: Spec, entering = body) {
  g.playerOne.play(entering);
  g.playerTwo.respond(saw, g.playerOne.at(entering, "standby"));
  settle(g);
}
it("Saw You Coming negates all Enter effects but preserves entry, static effects, and later Attack effects", () => {
  const g = game();
  const p1Hand = g.playerOne.handCount();
  answerSaw(g);
  expect(g.playerOne.handCount()).toBe(p1Hand - 1);
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerOne.atk(body)).toBe(6);
  expect(g.playerOne.dfn(body)).toBe(5);
  expect(g.playerOne.ready(body)).toBe(true);
  expect(g.playerTwo.at(saw, "oblivion")).toBeDefined();
  g.playerOne.attack(body, g.playerTwo.contender());
  settle(g);
  expect(g.playerOne.handCount()).toBe(p1Hand);
});
it("Saw You Coming draws even when the legal incoming Clash has no Enter effect", () => {
  const g = game(plain);
  answerSaw(g, plain);
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerOne.instances(plain).filter((card) => card.zone === "clash")).toHaveLength(2);
});
it("Saw You Coming negates Awe Factor even on an Irrefutable Clash", () => {
  const g = game(awe);
  answerSaw(g, awe);
  expect(g.playerOne.at(awe, "clash")).toBeDefined();
  expect(g.playerTwo.atk(plain)).toBe(5);
  expect(
    g.state.moveLog.some(
      (entry) => entry.public && entry.message.includes("Awe Factor Enter effect is negated"),
    ),
  ).toBe(true);
});
it("Saw You Coming's negation belongs to that play, not a later entry of the same card", () => {
  const g = game();
  answerSaw(g);
  g.playerOne.playAndResolve(bounce, g.playerOne.at(body, "clash"));
  g.resolveTriggerOrder();
  g.playerOne.playAndResolve(g.playerOne.at(body, "hand"));
  g.resolveTriggerOrder();
  expect(g.playerOne.atk(body)).toBe(7);
  expect(g.playerOne.dfn(body)).toBe(6);
  expect(g.playerOne.handCount()).toBe(5);
});
it.each(["missing", "in-play", "Action"] as const)(
  "Saw You Coming rejects %s targets without paying",
  (mode) => {
    const g = game();
    g.playerOne.play(mode === "Action" ? resource : body);
    const before = structuredClone(g.state);
    const target =
      mode === "missing"
        ? undefined
        : mode === "in-play"
          ? g.playerOne.at(plain, "clash")
          : g.playerOne.at(resource, "standby");
    expect(g.playerTwo.respondFail(saw, target)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it.each(["same-turn", "unpaid"] as const)(
  "Saw You Coming rejects %s activation without changing state",
  (mode) => {
    const g = game(body, mode === "same-turn" ? 2 : 1, mode === "unpaid" ? 1 : 3);
    g.playerOne.play(body);
    const before = structuredClone(g.state);
    expect(g.playerTwo.respondFail(saw, g.playerOne.at(body, "standby"))).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("Negating Saw You Coming preserves the entering Clash's Enter effects and prevents its draw", () => {
  const g = game();
  g.playerOne.play(body);
  g.playerTwo.respond(saw, g.playerOne.at(body, "standby"));
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerOne.atk(body)).toBe(7);
  expect(g.playerOne.dfn(body)).toBe(6);
  expect(g.playerTwo.handCount()).toBe(0);
});
it("Saw You Coming's delayed negation survives a copied Standby state", () => {
  const g = game();
  g.playerOne.play(body);
  const trapId = g.playerTwo.at(saw, "accessory").instanceId;
  g.playerTwo.respond(saw, g.playerOne.at(body, "standby"));
  while (g.state.standby.some((item) => item.cardId === trapId)) {
    const window = g.state.responseWindow;
    if (!window) throw new Error("Missing response window before Trap resolution");
    g.asPlayer(window.openFor).passRound();
  }
  expect(
    g.state.standby.find((item) => item.cardId === g.playerOne.at(body, "standby").instanceId)
      ?.negateEnterEffects,
  ).toBe(true);
  const copy = Spec.fromState(structuredClone(g.state));
  settle(copy);
  expect(copy.playerOne.atk(body)).toBe(6);
  expect(copy.playerOne.dfn(body)).toBe(5);
});
it("Saw You Coming does not draw if its target leaves Standby before resolution", () => {
  const g = game();
  const incoming = g.playerOne.play(body);
  g.playerTwo.respond(saw, incoming);
  g.playerOne.respond(removeIncoming, incoming);
  settle(g);
  expect(g.playerTwo.handCount()).toBe(0);
  expect(g.zone(incoming)).toBe("banished");
  expect(g.playerOne.instances(body).filter((card) => card.zone === "clash")).toHaveLength(0);
});
it("Saw You Coming still resolves when its physical Trap leaves the Accessory Zone", () => {
  const g = game();
  const incoming = g.playerOne.play(body);
  g.playerTwo.respond(saw, incoming);
  g.playerOne.respond(removeTrap, g.playerTwo.at(saw, "accessory"));
  settle(g);
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerOne.atk(body)).toBe(6);
  expect(g.playerOne.dfn(body)).toBe(5);
});
it("Saw You Coming also negates Enter abilities granted by a continuing effect", () => {
  const grant: AcClashCard = {
    ...plain,
    id: "saw-grant",
    name: "Grant Enter",
    abilities: [
      {
        kind: "static",
        text: "Friendly Clash cards get Enter: Draw",
        grantAbility: {
          target: { type: "card", cardTypes: ["clash"], controller: "friendly", zones: ["clash"] },
          ability: {
            kind: "triggered",
            text: "Granted Enter: Draw",
            trigger: { event: "enterPlay" },
            effects: [{ type: "draw", controller: "friendly", amount: 1 }],
          },
        },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 2,
    definitions: [hero, body, resource, grant],
    playerOne: { contender: hero, clash: [grant], hand: [body], deck: [resource, resource] },
    playerTwo: {
      contender: hero,
      accessory: [{ card: saw, faceDown: true, setOnTurn: 1 }],
      resource: [resource, white],
      deck: [resource],
    },
  });
  answerSaw(g);
  expect(g.playerOne.handCount()).toBe(0);
  expect(g.playerTwo.handCount()).toBe(1);
  expect(g.playerOne.dfn(body)).toBe(5);
});
it("Rally Forces creates one ready red Harbinger War Minion that can obstruct the current attack", () => {
  const g = game();
  g.playerOne.attack(g.playerOne.at(plain, "clash"), g.playerTwo.contender());
  g.playerTwo.respond(rally);
  settle(g);
  const tokens = Object.values(g.state.cards).filter((card) => card.isToken);
  expect(tokens).toHaveLength(1);
  const token = tokens[0];
  expect(token.controller).toBe("player-two");
  expect(token.ready).toBe(true);
  expect(g.atk(token)).toBe(1);
  expect(g.dfn(token)).toBe(1);
  expect(g.state.definitions[token.definitionId]).toMatchObject({
    name: "War Minion",
    colors: ["red"],
    affiliation: "harbinger",
  });
  expect(g.playerTwo.at(rally, "oblivion")).toBeDefined();
  g.playerTwo.obstruct([token]);
  g.clashToDamage();
  expect(g.playerTwo.health()).toBe(30);
});
it("Rally Forces cannot answer a Counter-Play window", () => {
  const g = game();
  g.playerOne.play(body);
  const before = structuredClone(g.state);
  expect(g.playerTwo.respondFail(rally)).toBeTruthy();
  expect(g.state).toEqual(before);
});
