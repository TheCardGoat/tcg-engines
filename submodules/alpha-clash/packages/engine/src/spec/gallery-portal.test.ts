import { alphaClashExpertCandidates } from "../automation/candidates.ts";
import { expect, it } from "vite-plus/test";
import { getCard, action, clashCard, accessory } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords, keywordValue } from "../state.ts";
import {
  select,
  gallery,
  red,
  black,
  green,
  blue,
  triggers,
  roundTrip,
  resolve,
  spent,
} from "./nexus-helpers.ts";

const edwards = gallery("ac5-010"),
  death = gallery("ac5-013"),
  krung = gallery("ac5-014"),
  warmonger = gallery("ac5-015"),
  dean = gallery("ac5-016"),
  guard = gallery("ac5-017"),
  morac = gallery("ac5-018");
const ground = getCard("ac-ac5-004");
const pulse = action({
  id: "portal",
  name: "Portal",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [{ type: "activatePortal" }],
});
const clean = action({
  id: "clean",
  name: "Sweep",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        zones: ["clash", "clashground"],
        controller: "opponent",
        chosen: true,
      },
    },
  ],
});
const other = clashCard({
  id: "ally",
  name: "Ally",
  planet: "Earth",
  affiliation: "alpha-hunter",
  cost: { total: 0 },
  colors: ["blue"],
  attack: 1,
  defense: 2,
  keywords: ["flight"],
});
const definitions = [...stagedCardData, pulse, clean, other];

it("AC5-010 gives the planet bonus to either player and the affiliation bonus only to allies", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [edwards, dean] },
    playerTwo: { clash: [other] },
  });
  expect([g.playerOne.atk(edwards), g.playerOne.dfn(edwards)]).toEqual([1, 3]);
  expect([g.playerOne.atk(dean), g.playerOne.dfn(dean)]).toEqual([2, 3]);
  expect([g.playerTwo.atk(other), g.playerTwo.dfn(other)]).toEqual([1, 3]);
});
it("AC5-013 listens for a Clash sent by either player and resets at the turn boundary", () => {
  let g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [death], hand: [clean, clean] },
    playerTwo: { clash: [dean], clashground: [ground] },
  });
  const id = g.playerOne.at(death, "clash").instanceId;
  expect(effectiveKeywords(g.state, id)).toContain("interception");
  g.playerOne.play(clean, ground);
  triggers(g);
  expect(effectiveKeywords(g.state, id)).not.toContain("recover");
  g.playerOne.play(clean, dean);
  triggers(g);
  g = roundTrip(g);
  expect(keywordValue(g.state, id, "recover")).toBe(1);
  g.playerOne.endTurn();
  triggers(g);
  expect(effectiveKeywords(g.state, id)).not.toContain("recover");
});
it("AC5-015 uses a Bardaga discount, snapshots the entry buff and blanks other planets only while open", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [morac, edwards],
      resource: [black, green, blue],
      clashground: [ground],
      hand: [warmonger, pulse, pulse],
    },
    playerTwo: { clash: [other] },
  });
  const foe = g.playerTwo.at(other, "clash").instanceId;
  g.playerOne.play(warmonger);
  triggers(g);
  expect(spent(g)).toHaveLength(3);
  expect(g.playerOne.atk(morac)).toBe(4);
  expect(g.playerOne.atk(warmonger)).toBe(4);
  expect(effectiveKeywords(g.state, g.playerOne.at(warmonger, "clash").instanceId)).toContain(
    "breakthrough",
  );
  expect(g.playerTwo.dfn(other)).toBe(3);
  g.playerOne.play(pulse);
  triggers(g);
  expect(g.playerTwo.dfn(other)).toBe(2);
  expect(effectiveKeywords(g.state, foe)).not.toContain("flight");
  expect(effectiveKeywords(g.state, g.playerOne.at(morac, "clash").instanceId)).toContain("ambush");
  g.playerOne.play(pulse);
  triggers(g);
  expect(g.playerTwo.dfn(other)).toBe(3);
  expect(effectiveKeywords(g.state, foe)).toContain("flight");
  g.playerOne.endTurn();
  triggers(g);
  expect(g.playerOne.atk(morac)).toBe(2);
});
it.each([false, true])(
  "AC5-016 tracks the activating player, including opposing effects (%s)",
  (indirect) => {
    const g = Spec.fromFixture({
      definitions,
      playerOne: { hand: [pulse], resource: 5, clash: [{ card: dean, ready: false }] },
      playerTwo: { clash: [{ card: dean, ready: false }] },
    });
    if (indirect) g.playerOne.play(pulse);
    else g.playerOne.activatePortal();
    triggers(g);
    expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
    resolve(g, "yes");
    expect(g.playerOne.ready(dean)).toBe(false);
    expect(g.playerTwo.ready(dean)).toBe(true);
    expect([g.playerTwo.atk(dean), g.playerTwo.dfn(dean)]).toEqual([2, 3]);
  },
);
it("AC5-017 opens the Portal, locks out only the opponent including effects and releases the lock on loss", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      clash: [edwards, other],
      hand: [guard, pulse],
      resource: [black, black, black, black],
    },
    playerTwo: { hand: [pulse, clean], resource: 5 },
  });
  g.playerOne.play(guard);
  triggers(g);
  expect(g.state.portalOpen).toBe(true);
  g.playerOne.play(pulse);
  triggers(g);
  expect(g.state.portalOpen).toBe(false);
  g.playerOne.endTurn();
  triggers(g);
  g.playerTwo.pass();
  triggers(g);
  expect(g.playerTwo.portalFail()).toMatch(/prevents/);
  g.playerTwo.play(pulse);
  triggers(g);
  expect(g.state.portalOpen).toBe(false);
  g.playerTwo.play(clean, edwards);
  triggers(g);
  g.playerTwo.activatePortal();
  triggers(g);
  expect(g.state.portalOpen).toBe(true);
});
it("AC5-017 offers the extra card only on its own turn when closed", () => {
  const g = Spec.fromFixture({
    definitions,
    playerTwo: { clash: [guard], deck: [green, red, black] },
  });
  g.playerOne.endTurn();
  triggers(g);
  expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
  resolve(g, "yes");
  triggers(g);
  expect(g.playerTwo.hand(green)).toBeDefined();
});
it("AC5-014 and AC5-018 reject a closed Portal", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions,
    playerOne: { clash: [other], clashground: [ground] },
    playerTwo: {
      accessory: [
        { card: morac, faceDown: true },
        { card: krung, faceDown: true },
      ],
      resource: Array(6).fill(black),
    },
  });
  g.playerOne.attack(other, g.playerTwo.contender());
  expect(g.playerTwo.respondFail(krung)).toMatch(/condition/);
  expect(g.playerTwo.respondFail(morac, ground)).toMatch(/condition/);
});
it("AC5-018 requires a Clashground, then AC5-014 pays for the second Ambush with three black", () => {
  let g = Spec.fromFixture({
    turnNumber: 3,
    portalOpen: true,
    definitions,
    playerOne: { clash: [other, edwards], clashground: [ground] },
    playerTwo: {
      accessory: [
        { card: morac, faceDown: true },
        { card: krung, faceDown: true },
      ],
      resource: [black, black, black, black, black],
    },
  });
  g.playerOne.attack(other, g.playerTwo.contender());
  expect(g.playerTwo.respondFail(morac)).toMatch(/target/);
  expect(alphaClashExpertCandidates(g.state, "player-two")).toContainEqual(
    expect.objectContaining({
      type: "respond",
      cardId: g.playerTwo.at(morac, "accessory").instanceId,
      targetId: g.playerOne.at(ground, "clashground").instanceId,
    }),
  );
  g.playerTwo.respond(morac, ground);
  triggers(g);
  expect(g.playerTwo.atk(morac)).toBe(4);
  expect(g.state.clashAmbushedThisTurn).toBe(1);
  g = roundTrip(g);
  g.clashToDamage();
  triggers(g);
  expect(g.playerTwo.atk(morac)).toBe(2);
  g.playerOne.attack(edwards, g.playerTwo.contender());
  g.playerTwo.respond(krung);
  triggers(g);
  expect(g.state.clashAmbushedThisTurn).toBe(2);
  expect(effectiveKeywords(g.state, g.playerTwo.at(krung, "clash").instanceId)).toContain(
    "interception",
  );
  expect(g.playerTwo.instances(black).filter((c) => c.zone === "resource" && c.ready)).toHaveLength(
    0,
  );
  g.clashToDamage();
  triggers(g);
  g.playerOne.endTurn();
  triggers(g);
  expect(g.state.clashAmbushedThisTurn).toBe(0);
  expect(g.playerTwo.atk(morac)).toBe(2);
});

const lead = gallery("ac5-002");
const weapon = accessory({
  id: "plain",
  name: "Sword",
  subtype: "weapon",
  colors: [],
  cost: { total: 0 },
  attachCost: {},
  abilities: [],
});
it.each(["Attack", "Defense", "Ready", "No bonus"])(
  "AC5-002 engages, draws with two Hunters then may choose %s",
  (mode) => {
    const g = Spec.fromFixture({
      definitions: [...definitions, weapon],
      playerOne: {
        contender: lead,
        hand: [pulse],
        deck: [red],
        clash: [{ card: dean, ready: false }, other],
        accessory: [weapon],
      },
    });
    g.playerOne.attach(weapon, other);
    triggers(g);
    const atk = g.playerOne.atk(other),
      def = g.playerOne.dfn(other);
    g.playerOne.play(pulse);
    triggers(g);
    // CR 603.3c. Declare modes and targets before the optional engagement.
    select(g, mode);
    if (mode === "Ready") resolve(g, g.playerOne.at(dean, "clash").instanceId);
    triggers(g);
    expect(g.playerOne.contender().ready).toBe(true);
    resolve(g, "yes");
    triggers(g);
    expect(g.playerOne.contender().ready).toBe(false);
    expect(g.playerOne.hand(red)).toBeDefined();
    expect(g.playerOne.atk(other)).toBe(atk + (mode === "Attack" ? 1 : 0));
    expect(g.playerOne.dfn(other)).toBe(def + (mode === "Defense" ? 1 : 0));
    expect(g.playerOne.dfn(dean)).toBe(2 + (mode === "Defense" ? 1 : 0));
    expect(g.playerOne.atk(dean)).toBe(1);
    expect(g.playerOne.ready(dean)).toBe(mode === "Ready");
    if (mode === "Ready")
      expect(g.playerOne.attackFail(dean, g.playerTwo.contender())).toMatch(/attack/);
  },
);
it("AC5-002 has a second Portal option at ten, consumed only by the next qualifying attachment", () => {
  let g = Spec.fromFixture({
    definitions: [...definitions, weapon],
    playerOne: {
      contender: lead,
      health: 10,
      hand: [pulse],
      clash: [red, other, dean],
      accessory: [weapon, weapon, weapon],
    },
  });
  g.playerOne.play(pulse);
  triggers(g);
  const mode = g.state.pendingChoices[0];
  if (mode?.kind !== "modal") throw Error("Missing Portal modes");
  expect(mode.options.some((o) => o.label.startsWith("Ready"))).toBe(false);
  select(g, "No bonus");
  triggers(g);
  for (let i = 0; i < 2 && g.state.pendingChoices.length; i++) {
    const choice = g.state.pendingChoices[0];
    if (choice.kind !== "option") throw Error("Missing Portal option");
    resolve(g, /breakthrough/i.test(choice.prompt) ? "yes" : "no");
    triggers(g);
  }
  expect(g.state.nextWeaponGrants).toHaveLength(1);
  g = roundTrip(g);
  const swords = g.playerOne.instances(weapon);
  g.playerOne.attach(swords[0], red);
  triggers(g);
  expect(g.state.nextWeaponGrants).toHaveLength(1);
  g.playerOne.attach(swords[1], other);
  triggers(g);
  expect(effectiveKeywords(g.state, g.playerOne.at(other, "clash").instanceId)).toContain(
    "breakthrough",
  );
  expect(g.state.nextWeaponGrants).toHaveLength(0);
  g.playerOne.attach(swords[2], dean);
  triggers(g);
  expect(effectiveKeywords(g.state, g.playerOne.at(dean, "clash").instanceId)).not.toContain(
    "breakthrough",
  );
  g.playerOne.endTurn();
  triggers(g);
  expect(effectiveKeywords(g.state, g.playerOne.at(other, "clash").instanceId)).not.toContain(
    "breakthrough",
  );
});
