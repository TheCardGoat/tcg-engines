import { expect, it } from "vite-plus/test";
import { getCard, action, clashCard, accessory } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../state.ts";
import {
  gallery,
  red,
  black,
  blue,
  green,
  roundTrip,
  select,
  resolve,
  triggers,
  settle,
  tokens,
} from "./nexus-helpers.ts";
const magnate = gallery("ac3-030"),
  cao = gallery("ac3-056"),
  linn = gallery("ac3-083"),
  moxie = gallery("ac4-117"),
  plan = gallery("ac4-p01"),
  doom = gallery("ac2-015");
const ambush = getCard("ac-ac3-007"),
  hunter = gallery("ac5-130"),
  ally = gallery("ac5-137");
const rogue = clashCard({
  id: "rogue",
  name: "Rogue",
  colors: [],
  affiliation: "rogue",
  cost: { total: 0 },
  attack: 2,
  defense: 5,
});
const weapon = accessory({
  id: "weapon",
  name: "Dagger",
  colors: [],
  subtype: "weapon",
  cost: { total: 0 },
  attachCost: { red: 1 },
  abilities: [],
});
const help = action({
  id: "help",
  name: "Rally",
  colors: [],
  subtype: "basic",
  cost: { total: 0 },
  effects: [
    {
      type: "modifyStats",
      target: { type: "contender", controller: "any", chosen: true },
      attack: 1,
      duration: "endOfTurn",
    },
  ],
});
const slay = action({
  ...help,
  id: "slay",
  name: "Slay",
  effects: [
    {
      type: "defeat",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
});
const definitions = [...stagedCardData, rogue, weapon, help, slay];
it.each([true, false])(
  "AC3-030 responds only when its controller targets it with a non-Buff Action (%s)",
  (own) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { contender: magnate, hand: [help] },
      playerTwo: { hand: [help] },
      activePlayer: own ? "player-one" : "player-two",
    });
    (own ? g.playerOne : g.playerTwo).play(help, g.playerOne.contender());
    triggers(g);
    expect(g.playerOne.atk(g.playerOne.contender())).toBe(3);
    expect(g.playerOne.dfn(g.playerOne.contender())).toBe(own ? 1 : 0);
  },
);
it("AC3-030 cannot attack the opposing Contender against three Clash cards, but may fight an engaged Clash", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: magnate },
    playerTwo: { clash: [{ card: rogue, ready: false }, hunter, ally] },
  });
  expect(g.playerOne.attackFail(g.playerOne.contender(), g.playerTwo.contender())).toMatch(
    /only attack/,
  );
  g.playerOne.attack(g.playerOne.contender(), rogue);
});
it("AC3-030 chooses Close Combat on turn start and draws for Victory", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [ally] },
    playerTwo: { contender: magnate, health: 15, deck: [red, green, blue] },
  });
  g.playerOne.endTurn();
  triggers(g);
  select(g, "Close Combat");
  triggers(g);
  g.playerTwo.pass();
  const b = g.playerTwo,
    before = b.handCount();
  b.attack(b.contender(), ally);
  g.clashToDamage();
  triggers(g);
  expect(g.playerOne.zone(ally)).toBe("oblivion");
  expect(b.handCount()).toBe(before + 1);
});
it.each([true, false])("AC3-056 may return a revealed Ambush, or leave it face up (%s)", (take) => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: cao },
    playerTwo: { accessory: [{ card: ambush, faceDown: true }] },
  });
  g.playerOne.activate(g.playerOne.contender(), 0, ambush);
  triggers(g);
  resolve(g, take ? "yes" : "no");
  triggers(g);
  expect(g.playerTwo.zone(ambush)).toBe(take ? "hand" : "accessory");
  expect(g.playerTwo.faceDown(ambush)).toBe(false);
});
it.each([1, 3])(
  "AC3-056 and 304.10 preserve a Trap's activation rights and its set-turn restriction (%i)",
  (turn) => {
    const g = Spec.fromFixture({
      definitions,
      turnNumber: 3,
      playerOne: { contender: cao, hand: [rogue] },
      playerTwo: {
        accessory: [{ card: doom, faceDown: true, setOnTurn: turn }],
        resource: [black, green],
      },
    });
    g.playerOne.activate(g.playerOne.contender(), 0, doom);
    triggers(g);
    expect(g.playerTwo.faceDown(doom)).toBe(false);
    g.playerOne.play(rogue);
    const command = {
      type: "respond" as const,
      playerId: "player-two" as const,
      cardId: g.playerTwo.at(doom, "accessory").instanceId,
      xValue: 2,
    };
    if (turn === 3) {
      expect(g.fail(command)).toMatch(/turn it was set/);
      return;
    }
    g.run(command);
    triggers(g);
    expect(g.playerTwo.zone(doom)).toBe("oblivion");
    expect(g.playerOne.dfn(rogue)).toBe(3);
  },
);
it("AC3-056 can engage to ready the Rogue receiving a Weapon, not a different friendly Rogue", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: cao,
      clash: [
        { card: rogue, ready: false },
        { card: rogue, ready: false },
      ],
      accessory: [weapon],
      resource: [red],
    },
  });
  const [first, second] = Object.values(g.state.cards).filter(
    (c) => c.definitionId === rogue.id && c.zone === "clash",
  );
  g.playerOne.attach(weapon, second);
  triggers(g);
  g = roundTrip(g);
  resolve(g, "yes");
  triggers(g);
  expect(g.playerOne.ready(g.playerOne.contender())).toBe(false);
  expect(g.playerOne.ready(second)).toBe(true);
  expect(g.playerOne.ready(first)).toBe(false);
});
it("AC3-056 gains defense and draws at the attack threshold", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: cao, health: 15, deck: [blue, green] },
  });
  g.playerOne.attack(g.playerOne.contender(), g.playerTwo.contender());
  triggers(g);
  expect(g.playerOne.zone(blue)).toBe("hand");
  expect(g.playerOne.dfn(g.playerOne.contender())).toBe(1);
});
it("AC3-083 grants the ready attack exception only to Clash cards and only against Bounty", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: linn, clash: [rogue] },
    playerTwo: { clash: [hunter, { card: ally, counters: { bounty: 1 } }] },
  });
  const a = g.playerOne;
  expect(a.attackFail(a.contender(), ally)).toMatch(/ready/i);
  expect(a.attackFail(rogue, hunter)).toMatch(/ready/i);
  a.attack(rogue, ally);
  expect(g.state.clash?.targetId).toBe(g.playerTwo.at(ally, "clash").instanceId);
});
it("AC3-083 diminishes twice for each defeated Bounty, applies the Rogue bonus just once and only this turn", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { contender: linn, health: 10, hand: [slay, slay], clash: [rogue] },
    playerTwo: {
      clash: [
        { card: hunter, counters: { bounty: 1 } },
        { card: ally, counters: { bounty: 1 } },
      ],
      deck: [red, green, blue, black, red, green, blue],
    },
  });
  for (const [index, victim] of [hunter, ally].entries()) {
    g.playerOne.play(slay, victim);
    triggers(g);
    expect(g.state.deckOrder["player-two"]).toHaveLength(7 - 2 * (index + 1));
    expect(g.playerOne.atk(rogue)).toBe(3);
  }
  g.playerOne.endTurn();
  triggers(g);
  expect(g.playerOne.atk(rogue)).toBe(2);
});
it("AC4-117 makes one Badge, raises attack only when attached, and grants Fortitude with a second Weapon", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      contender: moxie,
      health: 15,
      clash: [hunter, ally, ally],
      accessory: [weapon],
      resource: [red, red],
      hand: [slay, slay],
    },
  });
  const a = g.playerOne;
  for (const victim of Object.values(g.state.cards).filter(
    (c) => c.definitionId === ally.id && c.zone === "clash",
  )) {
    a.play(slay, victim);
    triggers(g);
  }
  const badges = tokens(g, "Badge");
  expect(badges).toHaveLength(1);
  const id = a.at(hunter, "clash").instanceId;
  expect(a.atk(hunter)).toBe(2);
  a.attach(badges[0], hunter);
  triggers(g);
  expect(a.atk(hunter)).toBe(3);
  expect(effectiveKeywords(g.state, id)).not.toContain("fortitude");
  a.attach(weapon, hunter);
  triggers(g);
  expect(effectiveKeywords(g.state, id)).toContain("fortitude");
});
it("AC4-P01 counter-play permits a later Ambush from hand while preserving actual play origin and costing, then expires", () => {
  let g = Spec.fromFixture({
    definitions,
    portalOpen: true,
    playerOne: { hand: [rogue, hunter], resource: [red, red, red] },
    playerTwo: { hand: [ambush], resource: [black], accessory: [{ card: plan, faceDown: true }] },
  });
  g.playerOne.play(rogue);
  expect(g.playerTwo.respondFail(ambush)).toMatch(/Accessory Zone/);
  g.playerTwo.respond(plan);
  triggers(g);
  g = roundTrip(g);
  g.playerOne.play(hunter);
  g.playerTwo.respond(ambush);
  expect(g.state.standby.at(-1)).toMatchObject({ playedFrom: "hand", trapActivation: true });
  expect(g.state.responseWindow?.kind).toBe("counter-trap");
  triggers(g);
  expect(g.playerTwo.zone(ambush)).toBe("clash");
  expect(g.state.clashAmbushedThisTurn).toBe(1);
  g.playerOne.endTurn();
  triggers(g);
  expect(g.state.ambushFromHand).toBeUndefined();
});
it("AC4-P01 counter-attack grants Necrotic only to a Discarded Clash that entered this turn", () => {
  const g = Spec.fromFixture({
    definitions,
    turnNumber: 3,
    playerOne: { clash: [rogue] },
    playerTwo: {
      accessory: [{ card: plan, faceDown: true }],
      resource: [blue],
      clash: [
        { card: ambush, enteredPlayOnTurn: 3 },
        { card: ambush, enteredPlayOnTurn: 2 },
      ],
    },
  });
  const [fresh, older] = Object.values(g.state.cards).filter(
    (c) => c.definitionId === ambush.id && c.zone === "clash",
  );
  g.playerOne.attack(rogue, g.playerTwo.contender());
  expect(g.playerTwo.respondFail(plan, older)).toBeTruthy();
  g.playerTwo.respond(plan, fresh);
  settle(g);
  expect(effectiveKeywords(g.state, fresh.instanceId)).toContain("necrotic");
});

const flare = gallery("ac3-110");
const blast = action({
  ...help,
  id: "blast",
  name: "Blast",
  effects: [
    {
      type: "dealDamage",
      amount: 2,
      damageType: "non-clash",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], controller: "opponent" },
    },
  ],
});
const burn = action({
  ...help,
  id: "burn",
  name: "Burn",
  effects: [
    {
      type: "dealDamage",
      amount: 1,
      damageType: "non-clash",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], controller: "opponent" },
    },
  ],
});
it("AC3-110 triggers only once for two opposing defeats from the same damage and sends that Nova for Flight", () => {
  let g = Spec.fromFixture({
    definitions: [...definitions, blast],
    playerOne: { contender: flare, clash: [rogue], health: 15, hand: [blast] },
    playerTwo: { contender: magnate, clash: [ally, hunter] },
  });
  g.playerOne.play(blast);
  settle(g);
  const b = g.playerTwo,
    life = b.health();
  expect(g.state.pendingChoices[0]?.kind).toBe("target");
  resolve(g, b.contender().instanceId);
  triggers(g);
  expect(g.playerTwo.health()).toBe(life - 1);
  expect(g.playerTwo.zone(hunter)).toBe("oblivion");
  expect(g.playerTwo.zone(ally)).toBe("oblivion");
  const novas = tokens(g, "Nova");
  expect(novas).toHaveLength(1);
  expect(g.state.definitions[novas[0].definitionId]).toMatchObject({
    cardType: "accessory",
    subtype: "relic",
    colors: ["red"],
  });
  g = roundTrip(g);
  const a = g.playerOne,
    id = a.at(rogue, "clash").instanceId;
  a.activate(a.contender(), 1, rogue, undefined, undefined, [novas[0]]);
  triggers(g);
  expect(a.ready(a.contender())).toBe(false);
  expect(tokens(g, "Nova")).toHaveLength(0);
  expect(effectiveKeywords(g.state, id)).toContain("flight");
  a.endTurn();
  triggers(g);
  expect(effectiveKeywords(g.state, id)).not.toContain("flight");
});
it("AC3-110 ignores an unrelated defeat of a previously damaged Clash", () => {
  const g = Spec.fromFixture({
    definitions: [...definitions, burn],
    playerOne: { contender: flare, hand: [burn, slay] },
    playerTwo: { clash: [hunter] },
  });
  g.playerOne.play(burn);
  triggers(g);
  expect(g.playerTwo.dfn(hunter)).toBe(1);
  g.playerOne.play(slay, hunter);
  triggers(g);
  expect(g.playerTwo.zone(hunter)).toBe("oblivion");
  expect(tokens(g, "Nova")).toHaveLength(0);
});
it("380.80b makes Nova tokens from Frozen Tundra, Stoking Flames and Nova Radiator interchangeable for Supernova", () => {
  const tundra = getCard("ac-ac3-111"),
    stoke = getCard("ac-ac3-120"),
    radiator = getCard("ac-ac3-118"),
    supernova = getCard("ac-ac3-135");
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [tundra, stoke, stoke, stoke, stoke, supernova],
      resource: Array.from({ length: 20 }, () => red),
      clash: [radiator],
      deck: [green, blue, black, green],
    },
  });
  const a = g.playerOne;
  a.play(tundra);
  triggers(g);
  expect(tokens(g, "Nova")).toHaveLength(2);
  for (let i = 0; i < 4; i++) {
    a.play(stoke);
    triggers(g);
  }
  a.activate(radiator);
  triggers(g);
  const ids = tokens(g, "Nova").map((c) => c.instanceId);
  expect(ids).toHaveLength(7);
  const hand = a.handCount();
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: a.hand(supernova).instanceId,
    sendCostCardIds: ids,
    modeIndices: [2, 3],
  });
  triggers(g);
  expect(tokens(g, "Nova")).toHaveLength(0);
  expect(a.handCount()).toBe(hand + 1);
  expect(a.zone(tundra)).toBe("oblivion");
});
