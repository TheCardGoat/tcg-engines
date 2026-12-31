import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcCardDefinition,
  AcClashCard,
  AcClashgroundCard,
  AcColor,
} from "@tcg/alpha-clash-types";
import { resolveEffectTargets } from "../../effects.ts";
import { Spec } from "../../testing/index.ts";
const beginning = getCard("ac-ac5-118");
const blue: AcActionCard = {
  id: "begin-blue",
  name: "Blue",
  cardType: "action",
  subtype: "basic",
  colors: ["blue"],
  cost: { total: 0 },
  effects: [],
};
const body: AcClashCard = {
  id: "begin-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const draw: AcActionCard = {
  ...blue,
  id: "begin-draw",
  name: "Draw",
  effects: [{ type: "draw", controller: "friendly", amount: 1 }],
};
const negate: AcActionCard = {
  ...blue,
  id: "begin-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "negate" }],
};
function fixture(
  target: AcCardDefinition = draw,
  colors: readonly (readonly AcColor[])[] = [],
  resources = 4,
) {
  const bodies: AcClashCard[] = colors.map((colors, i) => ({
    ...body,
    id: `begin-color-${i}`,
    name: `Color ${i}`,
    colors,
  }));
  return Spec.fromFixture({
    turnNumber: 3,
    definitions: [target, blue, body, negate, ...bodies],
    playerOne: {
      hand: [target, negate],
      resource: Array.from({ length: 8 }, () => blue),
      deck: [blue, blue],
    },
    playerTwo: {
      hand: [beginning],
      clash: bodies,
      resource: Array.from({ length: resources }, () => blue),
      deck: [blue, blue],
    },
  });
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function readyResources(g: Spec) {
  return Object.values(g.state.cards).filter(
    (c) => c.controller === "player-two" && c.zone === "resource" && c.ready,
  ).length;
}
it("retains the printed cost and Counter - Play condition", () => {
  expect(beginning).toMatchObject({
    cardType: "action",
    subtype: "quick",
    cost: { total: 4, pips: { blue: 3 } },
    counterTags: ["counter-play"],
  });
});
it.each([
  { colors: [] as AcColor[][], paid: 4 },
  { colors: [["red"]] as AcColor[][], paid: 3 },
  { colors: [["red"], ["red"]] as AcColor[][], paid: 3 },
  { colors: [["blue", "red"]] as AcColor[][], paid: 2 },
  {
    colors: [
      ["blue", "red"],
      ["red", "green"],
    ] as AcColor[][],
    paid: 1,
  },
  { colors: [["white", "blue", "black", "red", "green"]] as AcColor[][], paid: 1 },
  { colors: [[]] as AcColor[][], paid: 4 },
])("counts different colors, keeping the generic resource: $colors", ({ colors, paid }) => {
  const g = fixture(draw, colors);
  g.playerOne.play(draw);
  g.playerTwo.respond(beginning, g.playerOne.at(draw, "standby"));
  expect(readyResources(g)).toBe(4 - paid);
  settle(g);
  expect(g.playerOne.at(draw, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(2);
  expect(g.playerTwo.at(beginning, "banished")).toBeDefined();
  expect(g.state.sentToOblivionThisTurn["player-one"]).toBe(1);
});
it("can decline the optional color discount", () => {
  const g = fixture(draw, [["red", "blue", "green"]]);
  g.playerOne.play(draw);
  g.run({
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.at(beginning, "hand").instanceId,
    targetId: g.playerOne.at(draw, "standby").instanceId,
    declineSelfCostReduction: true,
  });
  expect(readyResources(g)).toBe(0);
  settle(g);
});
it("still requires a generic resource with all five colors", () => {
  const g = fixture(draw, [["white", "blue", "black", "red", "green"]], 0);
  g.playerOne.play(draw);
  expect(g.playerTwo.respondFail(beginning, g.playerOne.at(draw, "standby"))).toBeTruthy();
  expect(g.playerTwo.at(beginning, "hand")).toBeDefined();
});
it("does not count opposing Clashes, resourced Clashes, or face-down Ambush cards", () => {
  const colored: AcClashCard = {
    ...body,
    id: "begin-excluded",
    colors: ["red", "green", "white"],
    keywords: ["ambush"],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [colored, draw, blue],
    playerOne: { hand: [draw], clash: [colored] },
    playerTwo: {
      hand: [beginning],
      resource: [blue, blue, blue, { card: colored }],
      accessory: [{ card: colored, faceDown: true, setOnTurn: 1 }],
    },
  });
  g.playerOne.play(draw);
  g.playerTwo.respond(beginning, g.playerOne.at(draw, "standby"));
  expect(readyResources(g)).toBe(0);
  settle(g);
});
const enter = [
  {
    kind: "triggered",
    text: "Enter: Draw",
    trigger: { event: "enterPlay" },
    effects: [{ type: "draw", controller: "friendly", amount: 1 }],
  },
] as const;
const permanents: (
  | AcClashCard
  | AcClashgroundCard
  | Extract<AcAccessoryCard, { subtype: "weapon" | "relic" }>
)[] = [
  { ...body, id: "begin-clash", cost: { total: 3 }, abilities: enter },
  {
    id: "begin-ground",
    name: "Ground",
    cardType: "clashground",
    colors: [],
    cost: { total: 3 },
    abilities: enter,
  },
  {
    id: "begin-relic",
    name: "Relic",
    cardType: "accessory",
    subtype: "relic",
    colors: [],
    cost: { total: 3 },
    abilities: enter,
  },
  {
    id: "begin-weapon",
    name: "Weapon",
    cardType: "accessory",
    subtype: "weapon",
    colors: [],
    cost: { total: 3 },
    attachCost: {},
    abilities: enter,
  },
];
it.each(permanents)("sends a pending $cardType to Oblivion before it enters", (target) => {
  const g = fixture(target);
  g.playerOne.play(target);
  g.playerTwo.respond(beginning, g.playerOne.at(target, "standby"));
  settle(g);
  expect(g.playerOne.at(target, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(2);
  expect(g.playerTwo.at(beginning, "banished")).toBeDefined();
});
it("rejects initial resource cost four before payment", () => {
  const expensive: AcActionCard = {
    ...draw,
    id: "begin-expensive",
    cost: { total: 4 },
    selfCostReduction: { amount: "all" },
  };
  const g = fixture(expensive);
  g.playerOne.play(expensive);
  expect(g.playerTwo.respondFail(beginning, g.playerOne.at(expensive, "standby"))).toBeTruthy();
  expect(readyResources(g)).toBe(4);
});
it.each([0, 3, 4])("uses declared X=%i while the target is in Standby", (x) => {
  const target: AcActionCard = { ...draw, id: "begin-x", cost: { total: 0, x: true } };
  const g = fixture(target);
  g.playerOne.play(target, undefined, x);
  if (x > 3) {
    expect(g.playerTwo.respondFail(beginning, g.playerOne.at(target, "standby"))).toBeTruthy();
    expect(readyResources(g)).toBe(4);
  } else {
    g.playerTwo.respond(beginning, g.playerOne.at(target, "standby"));
    settle(g);
    expect(g.playerOne.at(target, "oblivion")).toBeDefined();
  }
});
it.each(permanents)(
  "Irrefutable protects the pending $cardType; the response still banishes itself",
  (target) => {
    const protectedTarget = { ...target, keywords: ["irrefutable"] } satisfies AcCardDefinition;
    const g = fixture(protectedTarget);
    g.playerOne.play(protectedTarget);
    g.playerTwo.respond(beginning, g.playerOne.at(protectedTarget, "standby"));
    settle(g);
    const pending = g.instances(protectedTarget)[0];
    expect(pending.zone).not.toBe("oblivion");
    expect(g.state.deckOrder["player-one"]).toHaveLength(1);
    expect(g.playerTwo.at(beginning, "banished")).toBeDefined();
    expect(g.state.sentToOblivionThisTurn["player-one"]).toBe(0);
  },
);
it("a negated response does not banish itself or send the original play", () => {
  const g = fixture(draw);
  g.playerOne.play(draw);
  g.playerTwo.respond(beginning, g.playerOne.at(draw, "standby"));
  g.playerOne.respond(negate);
  settle(g);
  expect(g.playerTwo.at(beginning, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
});
it("rejects an in-play Clash rather than a card being played", () => {
  const g = fixture(draw, [["red"]]);
  g.playerOne.play(draw);
  const target = Object.values(g.state.cards).find((c) => c.zone === "clash")!;
  expect(g.playerTwo.respondFail(beginning, target)).toBeTruthy();
  expect(readyResources(g)).toBe(4);
});
it("retains the pending physical target across a save", () => {
  const g = fixture(draw);
  g.playerOne.play(draw);
  g.playerTwo.respond(beginning, g.playerOne.at(draw, "standby"));
  const restored = Spec.fromState(structuredClone(g.state));
  settle(restored);
  expect(restored.playerOne.at(draw, "oblivion")).toBeDefined();
  expect(restored.playerTwo.at(beginning, "banished")).toBeDefined();
});
it("can target an older friendly physical play while answering an opponent's Quick", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [draw, negate, blue],
    playerOne: { hand: [draw, beginning], resource: [blue, blue, blue, blue], deck: [blue, blue] },
    playerTwo: { hand: [negate] },
  });
  g.playerOne.play(draw);
  g.playerTwo.respond(negate);
  g.playerOne.respond(beginning, g.playerOne.at(draw, "standby"));
  settle(g);
  expect(g.playerOne.at(draw, "oblivion")).toBeDefined();
  expect(g.playerOne.at(beginning, "banished")).toBeDefined();
});
it("excludes an Action copy while retaining the physical play as a target", () => {
  const delayed: AcActionCard = {
    ...draw,
    id: "begin-delayed",
    effects: [{ type: "optional", prompt: "Draw?", effects: draw.effects }],
  };
  const copy: AcActionCard = {
    ...negate,
    id: "begin-copy",
    effects: [
      {
        type: "copyAction",
        target: { type: "card", zones: ["standby"], cardTypes: ["action"], chosen: true },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [copy, delayed, blue],
    playerOne: {
      hand: [delayed, beginning],
      resource: [blue, blue, blue, blue],
      deck: [blue, blue, blue],
    },
    playerTwo: { hand: [copy] },
  });
  g.playerOne.play(delayed);
  g.playerTwo.respond(copy, g.playerOne.at(delayed, "standby"));
  settle(g);
  const copied = Object.values(g.state.cards).find((c) => c.isActionCopy);
  expect(copied?.zone).toBe("standby");
  expect(g.state.pendingChoices).toHaveLength(1);
  const candidates = resolveEffectTargets(
    g.state,
    { type: "card", zones: ["standby"], beingPlayed: true, costAtMost: 3 },
    {
      state: g.state,
      playerId: "player-one",
      sourceId: g.playerOne.at(beginning, "hand").instanceId,
    },
  );
  expect(candidates).not.toContain(copied!.instanceId);
  expect(candidates).toContain(g.playerOne.at(delayed, "standby").instanceId);
});
it("does not treat an activated Trap as a card being played", () => {
  const trap: AcAccessoryCard = {
    id: "begin-trap",
    name: "Trap",
    cardType: "accessory",
    subtype: "trap",
    colors: [],
    cost: { total: 0 },
    counterTags: ["counter-play"],
    effects: [],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [trap, draw, blue],
    playerOne: { hand: [draw, beginning], resource: [blue, blue, blue, blue] },
    playerTwo: { accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }] },
  });
  g.playerOne.play(draw);
  g.playerTwo.respond(trap);
  const candidates = resolveEffectTargets(
    g.state,
    { type: "card", zones: ["accessory", "standby"], beingPlayed: true },
    {
      state: g.state,
      playerId: "player-one",
      sourceId: g.playerOne.at(beginning, "hand").instanceId,
    },
  );
  expect(candidates).not.toContain(g.playerTwo.at(trap, "accessory").instanceId);
  expect(candidates).toContain(g.playerOne.at(draw, "standby").instanceId);
  expect(g.playerOne.respondFail(beginning, g.playerTwo.at(trap, "accessory"))).toBeTruthy();
});
it("does not banish itself if the sole pending target becomes illegal", () => {
  const remove: AcActionCard = {
    ...negate,
    id: "begin-remove",
    effects: [
      {
        type: "sendToOblivion",
        target: { type: "card", zones: ["standby"], beingPlayed: true, chosen: true },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [draw, remove, blue],
    playerOne: { hand: [draw, remove], deck: [blue, blue] },
    playerTwo: { hand: [beginning], resource: [blue, blue, blue, blue] },
  });
  g.playerOne.play(draw);
  g.playerTwo.respond(beginning, g.playerOne.at(draw, "standby"));
  g.playerOne.respond(remove, g.playerOne.at(draw, "standby"));
  settle(g);
  expect(g.playerOne.at(draw, "oblivion")).toBeDefined();
  expect(g.playerTwo.at(beginning, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(2);
});
it("counts the colors of a friendly Clash token", () => {
  const create: AcActionCard = {
    ...blue,
    id: "begin-create",
    effects: [
      {
        type: "createTokens",
        controller: "opponent",
        amount: 1,
        token: {
          name: "Colored token",
          cardType: "clash",
          affiliation: "alpha-hunter",
          colors: ["red", "green", "white"],
          attack: 1,
          defense: 8,
        },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [create, draw, blue],
    playerOne: { hand: [create, draw], deck: [blue, blue] },
    playerTwo: { hand: [beginning], resource: [blue] },
  });
  g.playerOne.play(create);
  settle(g);
  g.playerOne.play(draw);
  g.playerTwo.respond(beginning, g.playerOne.at(draw, "standby"));
  settle(g);
  expect(g.playerTwo.at(beginning, "banished")).toBeDefined();
  expect(readyResources(g)).toBe(0);
});
