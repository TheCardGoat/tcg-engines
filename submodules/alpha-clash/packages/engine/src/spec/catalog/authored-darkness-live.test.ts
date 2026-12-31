import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const darkness = getCard("ac-ac4-018");
const hero: AcContenderCard = {
  id: "live-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "live-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 7,
  defense: 8,
};
const resource: AcActionCard = {
  id: "live-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const reduce: AcActionCard = {
  ...resource,
  id: "live-reduce",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      attack: -1,
      defense: 0,
      duration: "endOfTurn",
    },
  ],
};
const reduceDef: AcActionCard = {
  ...reduce,
  id: "live-reduce-defense",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      attack: 0,
      defense: -1,
      duration: "endOfTurn",
    },
  ],
};
const reduceBoth: AcActionCard = {
  ...reduce,
  id: "live-reduce-both",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      attack: -1,
      defense: -1,
      duration: "endOfTurn",
    },
  ],
};
const buff: AcActionCard = {
  ...resource,
  id: "live-buff",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      attack: 1,
      defense: 0,
      duration: "endOfTurn",
    },
  ],
};
const damage: AcActionCard = {
  ...resource,
  id: "live-damage",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      amount: 1,
      damageType: "non-clash",
    },
  ],
};
const kill: AcActionCard = {
  ...damage,
  id: "live-kill",
  effects: [
    {
      type: "dealDamage",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      amount: 10,
      damageType: "non-clash",
    },
  ],
};
const bounce: AcActionCard = {
  ...resource,
  id: "live-bounce",
  effects: [{ type: "returnToHand", target: { type: "card", cardTypes: ["clash"], chosen: true } }],
};
const defs = [hero, body, resource, reduce, reduceDef, reduceBoth, buff, damage, kill, bounce];
function game() {
  return Spec.fromFixture({
    definitions: defs,
    playerOne: {
      contender: hero,
      clash: [darkness, body],
      hand: [reduce, reduce, reduceDef, reduceBoth, buff, damage, kill, bounce],
      deck: [resource, resource],
    },
    playerTwo: { contender: hero, clash: [body, body], hand: [reduce], deck: [resource, resource] },
  });
}
function atk(g: Spec) {
  return g.playerOne.atk(g.playerOne.at(darkness, "clash"));
}
it("The buff compares current stats with the new initial 2/2, not the printed 7/8", () => {
  const g = game();
  expect(atk(g)).toBe(2);
});
it.each([reduce, reduceDef, reduceBoth])(
  "A reduction below either initial property adds one attack ($id)",
  (effect) => {
    const g = game();
    g.playerOne.playAndResolve(effect, g.playerTwo.at(body, "clash"));
    expect(atk(g)).toBe(3);
    expect(g.playerOne.dfn(g.playerOne.at(darkness, "clash"))).toBe(3);
  },
);
it("A card below both initial stats counts once", () => {
  const g = game();
  g.playerOne.playAndResolve(reduceBoth, g.playerTwo.at(body, "clash"));
  expect(atk(g)).toBe(3);
});
it("Friendly cards below initial stats do not count", () => {
  const g = game();
  g.playerOne.playAndResolve(reduce, g.playerOne.at(body, "clash"));
  expect(atk(g)).toBe(2);
});
it("Two opposing cards below their initial stats add two attack", () => {
  const g = game();
  const cards = g.playerTwo.instances(body).filter((c) => c.zone === "clash");
  for (const c of cards) g.playerOne.playAndResolve(reduce, c);
  expect(atk(g)).toBe(4);
});
it("Non-clash damage lowering current defense contributes until the phase ends", () => {
  const g = game();
  g.playerOne.playAndResolve(damage, g.playerTwo.at(body, "clash"));
  expect(atk(g)).toBe(3);
  g.playerOne.endTurn();
  expect(atk(g)).toBe(2);
});
it("The live count falls when a reduced opposing card leaves play", () => {
  const g = game();
  const b = g.playerTwo.at(body, "clash");
  g.playerOne.playAndResolve(reduce, b);
  expect(atk(g)).toBe(3);
  g.playerOne.playAndResolve(bounce, b);
  expect(atk(g)).toBe(2);
});
it("The live count falls when a reduced opposing card is defeated", () => {
  const g = game();
  const b = g.playerTwo.at(body, "clash");
  g.playerOne.playAndResolve(reduce, b);
  expect(atk(g)).toBe(3);
  g.playerOne.playAndResolve(kill, b);
  expect(b.zone).toBe("oblivion");
  expect(atk(g)).toBe(2);
});
it("An existing reduction canceled by a later buff stops contributing", () => {
  const g = game();
  const b = g.playerTwo.at(body, "clash");
  g.playerOne.playAndResolve(reduce, b);
  expect(atk(g)).toBe(3);
  g.playerOne.playAndResolve(buff, b);
  expect(atk(g)).toBe(2);
});
it("Turn expiration removes the reduction and its counted bonus", () => {
  const g = game();
  g.playerOne.playAndResolve(reduce, g.playerTwo.at(body, "clash"));
  expect(atk(g)).toBe(3);
  g.playerOne.endTurn();
  expect(atk(g)).toBe(2);
});
it("A later entrant with low printed stats gets initial 2/2 and does not contribute", () => {
  const low: AcClashCard = { ...body, id: "live-low", attack: 1, defense: 1 };
  const g = Spec.fromFixture({
    activePlayer: "player-two",
    definitions: [...defs, low],
    playerOne: { contender: hero, clash: [darkness] },
    playerTwo: { contender: hero, hand: [low] },
  });
  g.playerTwo.playAndResolve(low);
  expect(atk(g)).toBe(2);
});
it("Copied reduced states compute the same live bonus", () => {
  const g = game();
  g.playerOne.playAndResolve(reduce, g.playerTwo.at(body, "clash"));
  const copy = Spec.fromState(structuredClone(g.state));
  expect(atk(copy)).toBe(3);
  g.playerOne.playAndResolve(bounce, g.playerTwo.at(body, "clash"));
  copy.playerOne.playAndResolve(bounce, copy.playerTwo.at(body, "clash"));
  expect(copy.state).toEqual(g.state);
  expect(atk(copy)).toBe(2);
});
it("Opposing copies with defense reduction compute their live bonuses without recursive overflow", () => {
  const g = Spec.fromFixture({
    definitions: defs,
    playerOne: { contender: hero, clash: [darkness], hand: [damage] },
    playerTwo: { contender: hero, clash: [darkness] },
  });
  g.playerOne.playAndResolve(damage, g.playerTwo.at(darkness, "clash"));
  expect(atk(g)).toBe(3);
  expect(g.playerTwo.atk(g.playerTwo.at(darkness, "clash"))).toBe(2);
});
