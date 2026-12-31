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

const spiritual = getCard("ac-ac1-064");
const energy = getCard("ac-ac1-110");
const shockwave = getCard("ac-ac1-089");
const gotcha = getCard("ac-ac1-044");
const inbound = getCard("ac-ac1-093");
const resource: AcActionCard = {
  id: "incoming-resource",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: ["white", "red", "blue", "green"],
  cost: { total: 0 },
  effects: [],
};
const hero: AcContenderCard = {
  id: "incoming-hero",
  name: "Hero",
  cardType: "contender",
  colors: ["blue"],
  symbols: ["alpha"],
  health: 30,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "incoming-body",
  name: "Incoming Clash",
  cardType: "clash",
  colors: [],
  cost: { total: 2 },
  attack: 4,
  defense: 5,
};
const later: AcClashCard = { ...body, id: "incoming-later", name: "Later Clash" };
const negate: AcActionCard = {
  ...resource,
  id: "incoming-negate",
  name: "Negate",
  subtype: "quick",
  counterTags: ["counter-play", "counter-trap"],
  effects: [{ type: "negate" }],
};
const drawTrap: AcAccessoryCard = {
  id: "incoming-draw-trap",
  name: "Draw Trap",
  cardType: "accessory",
  subtype: "trap",
  colors: [],
  cost: { total: 0 },
  counterTags: ["counter-play"],
  effects: [{ type: "draw", controller: "friendly", amount: 2 }],
};
const ambush: AcClashCard = {
  ...body,
  id: "incoming-ambush",
  name: "Ambush",
  cost: { total: 0 },
  keywords: ["ambush"],
  counterTags: ["counter-play"],
};
function settle(game: Spec) {
  for (let i = 0; i < 20 && game.state.responseWindow && !game.state.pendingChoices.length; i++)
    game.asPlayer(game.state.responseWindow.openFor).passRound();
}
function answer(game: Spec, optionId: string) {
  const c = game.state.pendingChoices[0];
  if (!c) throw new Error("Missing choice");
  game.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId });
  settle(game);
}
function incoming(trap: AcCardDefinition, clash = body) {
  return Spec.fromFixture({
    definitions: [resource, hero, clash, later, negate, trap],
    playerOne: {
      contender: hero,
      hand: [clash, negate, later, resource],
      accessory: [{ card: gotcha, faceDown: true, setOnTurn: 1 }],
      resource: Array.from({ length: 8 }, () => resource),
    },
    playerTwo: {
      hand: [negate],
      resource: [resource, resource],
      accessory: [{ card: trap, faceDown: true, setOnTurn: 1 }],
    },
  });
}
it.each([
  { trap: spiritual, cost: 2, attack: 3, defense: 4 },
  { trap: energy, cost: 3, attack: 4, defense: 3 },
  { trap: shockwave, cost: 4, attack: 4, defense: 5 },
])("$trap.name applies at entry with boundary cost $cost", ({ trap, cost, attack, defense }) => {
  const clash = { ...body, cost: { total: cost } };
  const game = incoming(trap, clash);
  game.playerOne.play(clash);
  game.playerTwo.respond(trap);
  game.playerOne.passRound();
  expect(game.playerOne.at(clash, "standby").temporaryMods).toHaveLength(0);
  expect(game.playerOne.at(clash, "standby").phaseDamage).toBe(0);
  expect(game.playerTwo.at(trap, "oblivion")).toBeDefined();
  settle(game);
  expect(game.playerOne.atk(clash)).toBe(attack);
  expect(game.playerOne.dfn(clash)).toBe(defense);
  expect(game.playerOne.at(clash, "clash").ready).toBe(trap !== shockwave);
});
it.each([
  { trap: spiritual, cost: 3 },
  { trap: energy, cost: 4 },
  { trap: shockwave, cost: 3 },
])("$trap.name rejects cost $cost before payment", ({ trap, cost }) => {
  const clash = { ...body, cost: { total: cost } };
  const game = incoming(trap, clash);
  game.playerOne.play(clash);
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(trap)).toBeTruthy();
  expect(game.state).toEqual(before);
});
it.each([spiritual, energy, shockwave])("$name rejects an Action play", (trap) => {
  const game = incoming(trap);
  game.playerOne.play(resource);
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(trap)).toBeTruthy();
  expect(game.state).toEqual(before);
});
it.each([spiritual, energy, shockwave])(
  "$name keeps its pending entry effect in a copied match",
  (trap) => {
    const clash = { ...body, cost: { total: trap === shockwave ? 4 : 2 } };
    const game = incoming(trap, clash);
    game.playerOne.play(clash);
    game.playerTwo.respond(trap);
    game.playerOne.passRound();
    const copied = Spec.fromState(structuredClone(game.state));
    settle(copied);
    expect(copied.playerOne.at(clash, "clash").ready).toBe(trap !== shockwave);
    expect(copied.playerOne.dfn(clash)).toBe(trap === spiritual ? 4 : trap === energy ? 3 : 5);
    expect(game.playerOne.at(clash, "standby")).toBeDefined();
  },
);
it.each([spiritual, energy, shockwave])(
  "$name cannot affect a negated Clash play or a later play",
  (trap) => {
    const clash = { ...body, cost: { total: trap === shockwave ? 4 : 2 } };
    const game = incoming(trap, clash);
    game.playerOne.play(clash);
    game.playerTwo.respond(trap);
    game.playerOne.passRound();
    game.playerTwo.respond(negate);
    settle(game);
    expect(game.playerOne.at(clash, "oblivion")).toBeDefined();
    expect(game.playerOne.at(clash, "oblivion").temporaryMods).toHaveLength(0);
    game.playerOne.play(later);
    settle(game);
    expect(game.playerOne.dfn(later)).toBe(5);
    expect(game.playerOne.at(later, "clash").ready).toBe(true);
  },
);
it.each([spiritual, energy, shockwave])(
  "Gotcha cancels $name before it creates an entry effect",
  (trap) => {
    const clash = { ...body, cost: { total: trap === shockwave ? 4 : 2 } };
    const game = incoming(trap, clash);
    game.playerOne.play(clash);
    game.playerTwo.respond(trap);
    game.playerOne.respond(gotcha);
    settle(game);
    expect(game.playerTwo.at(trap, "oblivion")).toBeDefined();
    expect(game.playerOne.at(gotcha, "oblivion")).toBeDefined();
    expect(game.playerOne.dfn(clash)).toBe(5);
    expect(game.playerOne.atk(clash)).toBe(4);
    expect(game.playerOne.at(clash, "clash").ready).toBe(true);
    // Gotcha explicitly sends the Trap; the incoming Clash still enters normally.
    expect(game.state.sentToOblivionThisTurn["player-two"]).toBe(1);
  },
);
it("Spiritual Defense expires only at end of turn", () => {
  const game = incoming(spiritual);
  game.playerOne.play(body);
  game.playerTwo.respond(spiritual);
  settle(game);
  expect(game.playerOne.atk(body)).toBe(3);
  expect(game.playerOne.dfn(body)).toBe(4);
  game.playerOne.endTurn();
  expect(game.playerOne.atk(body)).toBe(4);
  expect(game.playerOne.dfn(body)).toBe(5);
});
it.each([
  { trap: spiritual, defense: 1 },
  { trap: energy, defense: 2 },
])("$trap.name can defeat the entering Clash", ({ trap, defense }) => {
  const clash = { ...body, defense };
  const game = incoming(trap, clash);
  game.playerOne.play(clash);
  game.playerTwo.respond(trap);
  settle(game);
  expect(game.playerOne.at(clash, "oblivion")).toBeDefined();
  expect(game.state.defeatedThisTurn).toHaveLength(1);
  expect(game.state.sentToOblivionThisTurn["player-one"]).toBe(0);
});
it("Gotcha negates an activated Trap's draw", () => {
  const game = incoming(drawTrap);
  game.playerOne.play(body);
  game.playerTwo.respond(drawTrap);
  game.playerOne.respond(gotcha);
  settle(game);
  expect(game.playerTwo.handCount()).toBe(1);
  expect(game.playerTwo.at(drawTrap, "oblivion")).toBeDefined();
});
it("Gotcha cannot answer an Ambush activation", () => {
  const game = Spec.fromFixture({
    definitions: [resource, body, ambush],
    playerOne: {
      hand: [body],
      resource: [resource, resource],
      accessory: [{ card: gotcha, faceDown: true, setOnTurn: 1 }],
    },
    playerTwo: { accessory: [{ card: ambush, faceDown: true, setOnTurn: 1 }] },
  });
  game.playerOne.play(body);
  game.playerTwo.respond(ambush);
  const before = structuredClone(game.state);
  expect(game.playerOne.respondFail(gotcha)).toBeTruthy();
  expect(game.state).toEqual(before);
});
it("Streaks Inbound buffs the friendly Contender and copies its optional draw", () => {
  const game = Spec.fromFixture({
    definitions: [hero, body],
    playerOne: { contender: hero, clash: [body], hand: [inbound] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  game.playerOne.playAndResolve(inbound, game.playerOne.contender());
  expect(game.playerOne.atk(game.playerOne.contender())).toBe(2);
  const copy = Spec.fromState(structuredClone(game.state));
  answer(copy, "yes");
  expect(copy.playerOne.handCount()).toBe(1);
  answer(game, "no");
  expect(game.playerOne.handCount()).toBe(0);
});
it.each([
  { colors: ["white"] as const, symbols: ["alpha"] },
  { colors: ["blue"] as const, symbols: ["rogue"] },
])("Streaks Inbound rejects the wrong Contender $colors / $symbols", (fields) => {
  const contender = { ...hero, ...fields };
  const game = Spec.fromFixture({
    definitions: [contender, body],
    playerOne: { contender, clash: [body], hand: [inbound] },
  });
  game.playerOne.attack(body, game.playerTwo.contender());
  game.playerTwo.passRound();
  game.playerTwo.passRound();
  const before = structuredClone(game.state);
  expect(game.playerOne.playFail(inbound, game.playerOne.at(body, "clash"))).toBeTruthy();
  expect(game.state).toEqual(before);
});

it("Energy Blast uses initial cost, even when an incoming Clash paid only three", () => {
  const discounted: AcClashCard = {
    ...body,
    cost: { total: 4, pips: { red: 1 } },
    selfCostReduction: { pips: { red: 1 } },
  };
  const game = incoming(energy, discounted);
  game.playerOne.play(discounted);
  expect(
    game.playerOne.instances(resource).filter((c) => c.zone === "resource" && !c.ready),
  ).toHaveLength(3);
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(energy)).toBeTruthy();
  expect(game.state).toEqual(before);
});

it("Energy Blast's delayed damage is untargeted, survives JSON, and expires at phase end", () => {
  const protectedClash: AcClashCard = { ...body, keywords: ["safeguard"] };
  const game = incoming(energy, protectedClash);
  game.playerOne.play(protectedClash);
  game.playerTwo.respond(energy);
  game.playerOne.passRound();
  const saved = Spec.fromState(JSON.parse(JSON.stringify(game.state)));
  settle(saved);
  expect(saved.playerOne.at(protectedClash, "clash").phaseDamage).toBe(2);
  expect(saved.playerOne.at(protectedClash, "clash").clashDamage).toBe(0);
  expect(saved.playerOne.at(protectedClash, "clash").temporaryMods).toHaveLength(0);
  saved.playerOne.endTurn();
  expect(saved.playerOne.dfn(protectedClash)).toBe(5);
  expect(saved.playerOne.at(protectedClash, "clash").phaseDamage).toBe(0);
});

it("Energy Blast cannot activate on the turn it is set", () => {
  const game = Spec.fromFixture({
    definitions: [body, resource],
    playerOne: { hand: [body], resource: [resource, resource] },
    playerTwo: {
      accessory: [{ card: energy, faceDown: true, setOnTurn: 2 }],
      resource: [resource],
    },
    turnNumber: 2,
  });
  game.playerOne.play(body);
  const before = structuredClone(game.state);
  expect(game.playerTwo.respondFail(energy)).toBeTruthy();
  expect(game.state).toEqual(before);
});
