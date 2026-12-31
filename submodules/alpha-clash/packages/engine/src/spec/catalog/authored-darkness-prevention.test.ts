import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcClashgroundCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const darkness = getCard("ac-ac4-018");
const hero: AcContenderCard = {
  id: "prevent-hero",
  name: "Hero",
  cardType: "contender",
  health: 30,
  attack: 0,
  defense: 0,
  colors: ["black"],
};
const body: AcClashCard = {
  id: "prevent-body",
  name: "Body",
  cardType: "clash",
  attack: 3,
  defense: 6,
  colors: [],
  cost: { total: 0 },
};
const resource: AcActionCard = {
  id: "prevent-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const buff: AcActionCard = {
  ...resource,
  id: "prevent-buff",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      attack: 2,
      defense: 2,
      duration: "endOfTurn",
    },
  ],
};
const mixed: AcActionCard = {
  ...buff,
  id: "prevent-mixed",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      attack: 2,
      defense: -1,
      duration: "endOfTurn",
    },
  ],
};
const set: AcActionCard = {
  ...buff,
  id: "prevent-set",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      attack: 6,
      defense: 6,
      setAttack: true,
      setDefense: true,
      duration: "endOfTurn",
    },
  ],
};
const bounce: AcActionCard = {
  ...resource,
  id: "prevent-bounce",
  effects: [{ type: "returnToHand", target: { type: "card", cardTypes: ["clash"], chosen: true } }],
};
const damage: AcActionCard = {
  ...resource,
  id: "prevent-damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      amount: 1,
      damageType: "non-clash",
    },
  ],
};
const steal: AcActionCard = {
  ...resource,
  id: "prevent-steal",
  effects: [{ type: "takeControl", target: { type: "card", cardTypes: ["clash"], chosen: true } }],
};
const contenderBuff: AcActionCard = {
  ...buff,
  id: "prevent-contender",
  effects: [
    {
      type: "modifyStats",
      target: { type: "contender", controller: "opponent" },
      attack: 2,
      defense: 2,
      duration: "endOfTurn",
    },
  ],
};
const aura: AcClashgroundCard = {
  id: "prevent-aura",
  name: "Aura",
  cardType: "clashground",
  colors: [],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "All Clash +3/+3",
      statMod: {
        target: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
        attack: 3,
        defense: 3,
      },
    },
  ],
};
const enrage: AcClashCard = {
  ...body,
  id: "prevent-enrage",
  keywords: ["enrage"],
  keywordValues: { enrage: 2 },
};
const counter: AcClashCard = {
  ...body,
  id: "prevent-counter",
  name: "Counter entrant",
  counterTags: ["counter-play"],
  abilities: [
    {
      kind: "triggered",
      text: "Enter +2/+2",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "modifyStats",
          target: { type: "self" },
          attack: 2,
          defense: 2,
          duration: "endOfTurn",
        },
      ],
    },
  ],
};
const summon: AcActionCard = {
  ...resource,
  id: "prevent-summon",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        zones: ["hand"],
        nameIncludes: "Counter entrant",
      },
      destination: "clash",
      amount: 1,
    },
  ],
};
const defs = [
  hero,
  body,
  resource,
  buff,
  mixed,
  set,
  bounce,
  damage,
  steal,
  contenderBuff,
  aura,
  enrage,
  counter,
  summon,
];
function game(entry = true) {
  const g = Spec.fromFixture({
    definitions: defs,
    playerOne: {
      contender: hero,
      clash: [body],
      resource: Array.from({ length: 8 }, () => resource),
      hand: [
        darkness,
        buff,
        buff,
        mixed,
        set,
        bounce,
        damage,
        steal,
        contenderBuff,
        aura,
        resource,
      ],
      deck: [resource, resource],
    },
    playerTwo: {
      contender: hero,
      clash: [body, enrage],
      hand: [counter, buff, summon],
      deck: [resource, resource],
    },
  });
  if (entry) g.playerOne.playAndResolve(darkness);
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
}
it("The real Enter trigger prevents positive modifiers on opposing Clash", () => {
  const g = game();
  const b = g.playerTwo.at(body, "clash");
  g.playerOne.playAndResolve(buff, b);
  expect(g.playerTwo.atk(b)).toBe(2);
  expect(g.playerTwo.dfn(b)).toBe(2);
});
it("The friendly player's Clash can still receive positive modifiers", () => {
  const g = game();
  const b = g.playerOne.at(body, "clash");
  g.playerOne.playAndResolve(buff, b);
  expect(g.playerOne.atk(b)).toBe(4);
  expect(g.playerOne.dfn(b)).toBe(4);
});
it("Mixed modifiers prevent the increase while applying the decrease", () => {
  const g = game();
  const b = g.playerTwo.at(body, "clash");
  g.playerOne.playAndResolve(mixed, b);
  expect(g.playerTwo.atk(b)).toBe(2);
  expect(g.playerTwo.dfn(b)).toBe(1);
  expect(g.playerOne.atk(g.playerOne.at(darkness, "clash"))).toBe(3);
});
it("Stat-setting effects remain legal because prevention concerns +X/+X modifiers", () => {
  const g = game();
  const b = g.playerTwo.at(body, "clash");
  g.playerOne.playAndResolve(set, b);
  expect(g.playerTwo.atk(b)).toBe(6);
  expect(g.playerTwo.dfn(b)).toBe(6);
});
it("The turn-long restriction persists after Darkness returns to hand", () => {
  const g = game();
  g.playerOne.playAndResolve(bounce, g.playerOne.at(darkness, "clash"));
  const b = g.playerTwo.at(body, "clash");
  g.playerOne.playAndResolve(buff, b);
  expect(g.playerTwo.atk(b)).toBe(3);
  expect(g.playerTwo.dfn(b)).toBe(6);
});
it("Positive modifiers become available on the next turn", () => {
  const g = game();
  g.playerOne.endTurn();
  g.playerTwo.passRound();
  const b = g.playerTwo.at(body, "clash");
  g.playerTwo.playAndResolve(buff, b);
  expect(g.playerTwo.atk(b)).toBe(4);
  expect(g.playerTwo.dfn(b)).toBe(4);
});
it("Clash prevention does not prevent Contender modifiers", () => {
  const g = game();
  g.playerOne.playAndResolve(contenderBuff);
  expect(g.playerTwo.atk(g.playerTwo.contender())).toBe(2);
  expect(g.playerTwo.dfn(g.playerTwo.contender())).toBe(2);
});
it("Enrage cannot increase the opposing Clash's attack under the restriction", () => {
  const g = game();
  const b = g.playerTwo.at(enrage, "clash");
  g.playerOne.playAndResolve(damage, b);
  expect(g.playerTwo.atk(b)).toBe(2);
  expect(g.playerTwo.dfn(b)).toBe(1);
});
it("New positive static modifiers are prevented only for the restricted controller", () => {
  const g = game();
  g.playerOne.playAndResolve(aura);
  const b = g.playerTwo.at(body, "clash"),
    a = g.playerOne.at(body, "clash");
  expect(g.playerTwo.atk(b)).toBe(2);
  expect(g.playerTwo.dfn(b)).toBe(2);
  expect(g.playerOne.atk(a)).toBe(5);
  expect(g.playerOne.dfn(a)).toBe(5);
});
it("Later opposing entrants and their Enter buffs are subject to the ongoing restriction", () => {
  const g = game();
  g.playerOne.play(resource);
  g.playerTwo.respond(summon);
  settle(g);
  const b = g.playerTwo.at(counter, "clash");
  expect(g.playerTwo.atk(b)).toBe(2);
  expect(g.playerTwo.dfn(b)).toBe(2);
});
it("Control changes apply the restriction to the current controller", () => {
  const g = game();
  const b = g.playerTwo.at(body, "clash");
  g.playerOne.playAndResolve(steal, b);
  g.playerOne.playAndResolve(buff, b);
  expect(b.controller).toBe("player-one");
  expect(g.playerOne.atk(b)).toBe(4);
  expect(g.playerOne.dfn(b)).toBe(4);
});
it("Copied states retain the rule and resolve the same blocked increase", () => {
  const g = game();
  const copy = Spec.fromState(structuredClone(g.state));
  g.playerOne.playAndResolve(buff, g.playerTwo.at(body, "clash"));
  copy.playerOne.playAndResolve(buff, copy.playerTwo.at(body, "clash"));
  expect(copy.state).toEqual(g.state);
});
