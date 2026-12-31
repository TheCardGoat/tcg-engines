import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcClashCard,
  AcContenderCard,
  AcClashgroundCard,
} from "@tcg/alpha-clash-types";
import { getDefinition, effectiveKeywords } from "../../state.ts";
import { Spec, specState } from "../../testing/index.ts";
const bright = getCard("ac-ac4-060"),
  dark = getCard("ac-ac4-002");
const hero: AcContenderCard = {
  id: "faces-hero",
  name: "Hero",
  cardType: "contender",
  health: 30,
  attack: 0,
  defense: 0,
  colors: [],
};
const resource: AcActionCard = {
  id: "faces-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  cost: { total: 0 },
  colors: ["white", "black"],
  effects: [],
};
const wrong: AcActionCard = { ...resource, id: "faces-red", colors: ["red"] };
const body: AcClashCard = {
  id: "faces-body",
  name: "Shadowlight Fixture",
  cardType: "clash",
  attack: 3,
  defense: 7,
  cost: { total: 0 },
  colors: [],
};
const other: AcClashCard = { ...body, id: "faces-other", name: "Other" };
const flip: AcActionCard = {
  ...resource,
  id: "faces-flip",
  effects: [{ type: "flipContender", controller: "friendly" }],
};
const bounce: AcActionCard = {
  ...resource,
  id: "faces-bounce",
  effects: [
    { type: "returnToHand", target: { type: "card", zones: ["clash", "oblivion"], chosen: true } },
  ],
};
const ready: AcActionCard = {
  ...resource,
  id: "faces-ready",
  effects: [{ type: "ready", target: { type: "contender", controller: "friendly" } }],
};
const swap: AcActionCard = {
  ...resource,
  id: "faces-swap",
  effects: [
    {
      type: "switchStats",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      duration: "endOfTurn",
    },
  ],
};
const buff: AcActionCard = {
  ...resource,
  id: "faces-buff",
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], chosen: true },
      attack: 2,
      defense: 1,
      duration: "endOfTurn",
    },
  ],
};
const park: AcClashgroundCard = {
  id: "faces-park",
  name: "Park",
  cardType: "clashground",
  colors: [],
  cost: { total: 0 },
  abilities: [
    {
      kind: "static",
      text: "Clash get +0/+2",
      statMod: { target: { type: "card", cardTypes: ["clash"], zones: ["clash"] }, defense: 2 },
    },
  ],
};
const definitions = [hero, resource, wrong, body, other, flip, bounce, ready, swap, buff, park];
function setup(face = bright, health = 25, count = 4) {
  return Spec.fromFixture({
    definitions,
    playerOne: {
      contender: face,
      health,
      resource: Array.from({ length: count }, () => resource),
      clash: [body, other],
      oblivion: [body],
      hand: [flip, flip, bounce, ready, swap, swap, buff, buff, park],
      deck: [resource, resource, resource],
    },
    playerTwo: { contender: hero, clash: [body, other], deck: [resource, resource, resource] },
  });
}
function answer(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Missing target choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
function choose(g: Spec, id = g.playerOne.at(other, "clash").instanceId) {
  answer(g, id);
}
function activateFail(g: Spec, index: number) {
  return g.fail({
    type: "activateAbility",
    playerId: "player-one",
    cardId: g.playerOne.contender().instanceId,
    abilityIndex: index,
  });
}
it.each([bright, dark])("Real deck setup selects Bright Beacon from $name", (face) => {
  const g = new Spec(
    specState({
      validateDeck: false,
      p1: { contender: face, deck: Array.from({ length: 10 }, () => getCard("ac-ac4-072")) },
    }),
  );
  expect(g.playerOne.contender().definitionId).toBe(bright.id);
  expect(g.playerOne.health()).toBe(25);
  expect(getDefinition(g.state, g.playerOne.contender().instanceId).colors).toEqual(["white"]);
});
it("Bright's paid flip engages one black resource and retains the permanent", () => {
  const g = setup();
  const h = g.playerOne.contender();
  g.playerOne.activate(h, 0);
  expect(h.definitionId).toBe(dark.id);
  expect(h.ready).toBe(true);
  expect(g.playerOne.health()).toBe(25);
  expect(readyCount(g, "player-one")).toBe(3);
  expect(getDefinition(g.state, h.instanceId).colors).toEqual(["black"]);
});
it("Dark's paid flip uses white and gives its controller a mandatory target choice", () => {
  const g = setup(dark);
  g.playerOne.activate(g.playerOne.contender(), 1);
  expect(g.state.pendingChoices).toHaveLength(1);
  choose(g);
  expect(g.playerOne.atk(g.playerOne.at(other, "clash"))).toBe(7);
  expect(g.playerOne.dfn(g.playerOne.at(other, "clash"))).toBe(3);
  expect(readyCount(g, "player-one")).toBe(3);
});
it.each([
  [bright, 0],
  [dark, 1],
] as const)("The 25 activation is blocked above the health gate", (face, index) => {
  const g = setup(face, 26);
  const before = structuredClone(g.state);
  expect(activateFail(g, index)).toContain("condition");
  expect(g.state).toEqual(before);
});
it.each([
  [bright, 0],
  [dark, 1],
] as const)("The paid flip cannot use a wrong-colored resource", (face, index) => {
  const g = Spec.fromFixture({ definitions, playerOne: { contender: face, resource: [wrong] } });
  const before = structuredClone(g.state);
  activateFail(g, index);
  expect(g.state).toEqual(before);
});
it("Repeated paid flips are legal and use only the new face's flip trigger", () => {
  const g = setup();
  g.playerOne.activate(g.playerOne.contender(), 0);
  g.playerOne.activate(g.playerOne.contender(), 1);
  choose(g);
  g.playerOne.activate(g.playerOne.contender(), 0);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(readyCount(g, "player-one")).toBe(1);
});
it.each([
  [bright, 3],
  [dark, 4],
] as const)("The 15 engage activation is blocked above its health gate", (face, index) => {
  const g = setup(face, 16);
  const before = structuredClone(g.state);
  expect(activateFail(g, index)).toContain("condition");
  expect(g.state).toEqual(before);
});
it("The shared 15 activation cannot repeat after an effect readies the other face", () => {
  const g = setup(bright, 15);
  const h = g.playerOne.contender();
  g.playerOne.activate(h, 3);
  expect(h.definitionId).toBe(dark.id);
  expect(h.ready).toBe(false);
  g.playerOne.playAndResolve(ready);
  const before = structuredClone(g.state);
  expect(activateFail(g, 4)).toContain("already been activated");
  expect(g.state).toEqual(before);
});
it("Dark's 25 static buffs Shadowlight Clash on both sides and grants Torment", () => {
  const g = setup(dark);
  for (const p of [g.playerOne, g.playerTwo]) {
    const b = p.at(body, "clash");
    expect(p.atk(b)).toBe(3);
    expect(p.dfn(b)).toBe(8);
    expect(effectiveKeywords(g.state, b.instanceId)).toContain("torment");
    expect(p.dfn(p.at(other, "clash"))).toBe(7);
  }
});
it("The 25 static is inactive above 25 health", () => {
  const g = setup(dark, 26);
  const b = g.playerOne.at(body, "clash");
  expect(g.playerOne.dfn(b)).toBe(7);
  expect(effectiveKeywords(g.state, b.instanceId)).not.toContain("torment");
});
it("Dark's flip draws only after its own Clash returned to its hand", () => {
  const g = setup();
  g.playerOne.playAndResolve(bounce, g.playerOne.at(body, "clash"));
  const before = g.playerOne.handCount();
  g.playerOne.activate(g.playerOne.contender(), 0);
  expect(g.playerOne.handCount()).toBe(before + 1);
});
it.each(["opponent", "oblivion"])("Dark's flip does not draw after a return from %s", (from) => {
  const g = setup();
  g.playerOne.playAndResolve(
    bounce,
    from === "opponent" ? g.playerTwo.at(body, "clash") : g.playerOne.at(body, "oblivion"),
  );
  const before = g.playerOne.handCount();
  g.playerOne.activate(g.playerOne.contender(), 0);
  expect(g.playerOne.handCount()).toBe(before);
});
it("Dark loses health only at the start of its controller's turn", () => {
  const g = setup(dark);
  g.playerOne.endTurn();
  expect(g.playerOne.health()).toBe(25);
  g.playerTwo.passRound();
  g.playerTwo.endTurn();
  expect(g.playerOne.health()).toBe(24);
});
it("Switch snapshots current stats and then continuing static effects apply", () => {
  const g = setup(dark);
  g.playerOne.playAndResolve(park);
  const b = g.playerOne.at(other, "clash");
  expect(g.playerOne.dfn(b)).toBe(9);
  g.playerOne.activate(g.playerOne.contender(), 1);
  choose(g, b.instanceId);
  expect(g.playerOne.atk(b)).toBe(9);
  expect(g.playerOne.dfn(b)).toBe(5);
});
it("Switch replaces earlier temporary modifications, while later ones apply", () => {
  const g = setup();
  const b = g.playerOne.at(other, "clash");
  g.playerOne.playAndResolve(buff, b);
  g.playerOne.playAndResolve(swap, b);
  expect(g.playerOne.atk(b)).toBe(8);
  expect(g.playerOne.dfn(b)).toBe(5);
  g.playerOne.playAndResolve(buff, b);
  expect(g.playerOne.atk(b)).toBe(10);
  expect(g.playerOne.dfn(b)).toBe(6);
});
it("Switched stats expire at turn end", () => {
  const g = setup();
  const b = g.playerOne.at(other, "clash");
  g.playerOne.playAndResolve(swap, b);
  g.playerOne.endTurn();
  expect(g.playerOne.atk(b)).toBe(3);
  expect(g.playerOne.dfn(b)).toBe(7);
});
it("Bright can switch an opposing Clash and copied target choices agree", () => {
  const g = setup(dark);
  g.playerOne.activate(g.playerOne.contender(), 1);
  const copy = Spec.fromState(structuredClone(g.state));
  const b = g.playerTwo.at(body, "clash");
  choose(g, b.instanceId);
  choose(copy, b.instanceId);
  expect(g.playerTwo.atk(b)).toBe(7);
  expect(g.playerTwo.dfn(b)).toBe(3);
  expect(copy.state).toEqual(g.state);
});
function attackGame(resources = 1, target = body, face = bright, health = 25) {
  return Spec.fromFixture({
    definitions,
    playerOne: {
      contender: hero,
      clash: [other],
      resource: Array.from({ length: resources }, () => wrong),
    },
    playerTwo: {
      contender: face,
      health,
      clash: [{ card: target, ready: false }],
      resource: [resource],
    },
  });
}
it("Bright's attack tax pays from the attacking player's resources of any color", () => {
  const g = attackGame();
  g.playerOne.attack(other, g.playerTwo.at(body, "clash"));
  expect(readyCount(g, "player-one")).toBe(0);
  expect(readyCount(g, "player-two")).toBe(1);
});
it("An unpaid attack tax leaves the attacker and match unchanged", () => {
  const g = attackGame(0);
  const before = structuredClone(g.state);
  expect(g.playerOne.attackFail(other, g.playerTwo.at(body, "clash"))).toContain(
    "additional attack target cost",
  );
  expect(g.state).toEqual(before);
});
it.each([
  [other, bright, 25],
  [body, dark, 25],
  [body, bright, 26],
] as const)("Untaxed targets and inactive faces do not cost resources", (target, face, health) => {
  const g = attackGame(0, target, face, health);
  g.playerOne.attack(other, g.playerTwo.at(target, "clash"));
  expect(readyCount(g, "player-one")).toBe(0);
});
it("Bright's Contender can be attacked without paying its Clash tax", () => {
  const g = attackGame(0);
  g.playerOne.attack(other, g.playerTwo.contender());
  expect(g.state.clash?.targetId).toBe(g.playerTwo.contender().instanceId);
});

function readyCount(g: Spec, player: "player-one" | "player-two") {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === player && c.zone === "resource" && c.ready,
  ).length;
}

it.each(["yes", "no"])(
  "Warcry's printed Obstruct switch can answer %s, matching rule 604.7's example",
  (decision) => {
    const warcry = getCard("ac-ac3-070"),
      grantPark = getCard("ac-ac1-049");
    const g = Spec.fromFixture({
      definitions,
      playerOne: { contender: hero, clash: [body] },
      playerTwo: { contender: hero, clash: [warcry], clashground: [grantPark] },
    });
    const w = g.playerTwo.at(warcry, "clash");
    expect(g.playerTwo.atk(w)).toBe(1);
    expect(g.playerTwo.dfn(w)).toBe(10);
    g.playerOne.attack(body, g.playerTwo.contender());
    while (g.state.responseWindow) g.asPlayer(g.state.responseWindow.openFor).passRound();
    g.playerTwo.obstruct([w]);
    answer(g, decision);
    expect(g.playerTwo.atk(w)).toBe(decision === "yes" ? 10 : 1);
    expect(g.playerTwo.dfn(w)).toBe(decision === "yes" ? 3 : 10);
  },
);
it("An illegal ready target rejects the attack before paying its tax", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: hero, clash: [other], resource: [wrong] },
    playerTwo: { contender: bright, clash: [body] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.attackFail(other, g.playerTwo.at(body, "clash"))).toContain("Ready Clash");
  expect(g.state).toEqual(before);
});
it("Several attack taxes are summed and the full payment is atomic", () => {
  const tax: AcClashCard = {
    ...other,
    id: "faces-tax",
    abilities: [
      {
        kind: "static",
        text: "Extra attack cost",
        attackTargetCost: {
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["clash"],
            nameIncludes: "Shadowlight",
          },
          amount: 1,
        },
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [...definitions, tax],
    playerOne: { contender: hero, clash: [other], resource: [wrong] },
    playerTwo: { contender: bright, clash: [{ card: body, ready: false }, tax] },
  });
  const before = structuredClone(g.state);
  expect(g.playerOne.attackFail(other, g.playerTwo.at(body, "clash"))).toContain(
    "additional attack target cost",
  );
  expect(g.state).toEqual(before);
});
it("Dark's engage flip works at 15 and keeps the Contender engaged on Bright", () => {
  const g = setup(dark, 15);
  const h = g.playerOne.contender();
  g.playerOne.activate(h, 4);
  choose(g);
  expect(h.definitionId).toBe(bright.id);
  expect(h.ready).toBe(false);
  expect(g.playerOne.health()).toBe(15);
});
it("A paid flip can follow an engaged flip and does not ready the Contender", () => {
  const g = setup(bright, 15);
  const h = g.playerOne.contender();
  g.playerOne.activate(h, 3);
  g.playerOne.activate(h, 1);
  choose(g);
  expect(h.definitionId).toBe(bright.id);
  expect(h.ready).toBe(false);
});
