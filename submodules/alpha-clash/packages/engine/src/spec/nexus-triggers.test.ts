import { expect, it } from "vite-plus/test";
import { action, hawk, getCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../index.ts";
import { staged, green, black, red, white, settle, resolve, roundTrip } from "./nexus-helpers.ts";

const death = staged(5),
  redeemer = staged(6),
  marcus = staged(10),
  resiliency = staged(26),
  percival = staged(51),
  angel = staged(86),
  valen = staged(89),
  force = staged(96),
  strikes = staged(98),
  quarters = staged(145),
  dragon = staged(151),
  caster = staged(154),
  ready = staged(155),
  sinai = staged(165),
  intercede = staged(167),
  shield = getCard("ac-ac1-017"),
  ground = getCard("ac-ac7-143");
it.each([true, false])("116.4 charges Death's health payment only on acceptance (%s)", (take) => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [death], resource: [black], health: 12, clash: [caster] },
  });
  g.playerOne.play(death);
  settle(g);
  resolve(g, take ? "yes" : "no");
  expect(g.playerOne.health()).toBe(take ? 10 : 12);
  expect(g.state.portalOpen).toBe(take);
  expect(
    effectiveKeywords(g.state, g.playerOne.at(caster, "clash").instanceId).includes("brutal"),
  ).toBe(take);
});
it("grants Necrotic to another Death, excluding itself and enemy copies", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [redeemer, death, marcus] },
    playerTwo: { clash: [death] },
  });
  const has = (id: string) => effectiveKeywords(g.state, id).includes("necrotic");
  for (const card of [redeemer, death, marcus])
    expect(has(g.playerOne.at(card, "clash").instanceId)).toBe(card === death);
  expect(has(g.playerTwo.at(death, "clash").instanceId)).toBe(false);
});
it("draws for the initial controller before the gift and immediately changes the one-Clash bonus", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      hand: [marcus],
      clash: [valen],
      accessory: [resiliency],
      resource: [black],
      deck: [hawk],
    },
  });
  expect(g.playerOne.atk(valen)).toBe(3);
  const id = g.playerOne.play(marcus).instanceId;
  settle(g);
  expect(g.playerOne.hand(hawk)).toBeDefined();
  expect(g.state.cards[id]).toMatchObject({ controller: "player-two", owner: "player-one" });
  expect(g.playerOne.atk(valen)).toBe(3);
  const both = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clash: [valen, death], accessory: [resiliency] },
  });
  expect(both.playerOne.atk(valen)).toBe(2);
  expect(both.playerOne.dfn(death)).toBe(2);
});
it.each([true, false])("603.1d sends an Accessory only after a discard (%s)", (pay) => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [percival, red], resource: [green, green, green] },
    playerTwo: { accessory: [force] },
  });
  g.playerOne.play(percival, g.playerTwo.at(force, "accessory"));
  settle(g);
  g.resolveTriggerTargets();
  settle(g);
  resolve(g, pay ? "yes" : "no");
  if (pay && g.state.pendingChoices.length) resolve(g, g.playerOne.hand(red).instanceId);
  expect(g.playerOne.zone(red)).toBe(pay ? "oblivion" : "hand");
  expect(g.playerTwo.zone(force)).toBe(pay ? "oblivion" : "accessory");
});
it.each(["friendly", "enemy", "none"])(
  "704.41 checks the controller's Clashground (%s)",
  (owner) => {
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: {
        hand: [angel, ready],
        resource: [white, white, red, red],
        clash: [dragon],
        clashground: owner === "friendly" ? [ground] : [],
        deck: [hawk],
      },
      playerTwo: { clashground: owner === "enemy" ? [ground] : [] },
    });
    g.playerOne.playAndResolve(angel);
    settle(g);
    const enabled = owner === "friendly";
    expect(g.playerOne.handCount()).toBe(enabled ? 2 : 1);
    expect(g.playerOne.atk(angel)).toBe(enabled ? 3 : 2);
    expect(g.playerOne.dfn(dragon)).toBe(enabled ? 3 : 2);
    expect(effectiveKeywords(g.state, g.playerOne.at(dragon, "clash").instanceId)).toContain(
      "observant",
    );
    g.playerOne.play(ready);
    settle(g);
    if (enabled) resolve(g, "yes");
    expect(g.state.portalOpen).toBe(enabled);
  },
);
it("603.1b Challenge needs actual Clash damage to the opponent's Contender", () => {
  const setup = () =>
    Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { clash: [valen], health: 19 },
      playerTwo: { clash: [{ card: hawk, ready: false }] },
    });
  const g = setup();
  g.playerOne.attack(valen, g.playerTwo.contender());
  g.clashToDamage();
  settle(g);
  expect(g.playerOne.health()).toBe(20);
  const other = setup();
  other.playerOne.attack(valen, other.playerTwo.at(hawk, "clash"));
  other.clashToDamage();
  settle(other);
  expect(other.playerOne.health()).toBe(19);
});
it("only makes opponents attack and skips an exhausted or otherwise unable Clash card", () => {
  const setup = (ready: boolean, ours = false) =>
    Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { clash: [{ card: valen, ready }], accessory: ours ? [force] : [] },
      playerTwo: { accessory: ours ? [] : [force] },
    });
  const g = setup(true);
  expect(g.playerOne.endTurnFail()).toMatch(/attack/);
  g.playerOne.attack(valen, g.playerTwo.contender());
  g.clashToDamage();
  settle(g);
  g.playerOne.endTurn();
  setup(false).playerOne.endTurn();
  setup(true, true).playerOne.endTurn();
});
it("rewards a friendly Action and ignores a Clash card played by that player", () => {
  const play = action({
    id: "play",
    name: "Test reward",
    subtype: "basic",
    cost: { total: 0 },
    colors: [],
    effects: [],
  });
  const g = Spec.fromFixture({
    definitions: [...stagedCardData, play],
    playerOne: { accessory: [strikes], hand: [play, valen], resource: [white, white], health: 20 },
  });
  g.playerOne.playAndResolve(valen);
  settle(g);
  expect(g.playerOne.health()).toBe(20);
  g.playerOne.playAndResolve(play);
  settle(g);
  expect(g.playerOne.health()).toBe(22);
});
it("Quarters applies to Alphas on both sides and its Portal grant expires on turn change", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { clashground: [quarters], clash: [valen, ready], resource: 2 },
    playerTwo: { clash: [ready] },
  });
  expect(g.playerOne.atk(valen)).toBe(2);
  expect(g.playerOne.atk(ready)).toBe(3);
  expect(g.playerTwo.atk(ready)).toBe(3);
  g.playerOne.activatePortal();
  settle(g);
  const id = g.playerTwo.at(ready, "clash").instanceId;
  expect(effectiveKeywords(g.state, id)).toContain("brutal");
  g.playerOne.endTurn();
  expect(effectiveKeywords(g.state, id)).not.toContain("brutal");
});
it("preserves printed Barrage and the conditional Interception grant across a snapshot", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      clash: [sinai, intercede],
      accessory: [shield],
      resource: [black, black, black, black],
    },
  });
  const host = g.playerOne.at(intercede, "clash").instanceId;
  expect(effectiveKeywords(g.state, g.playerOne.at(sinai, "clash").instanceId)).toContain(
    "barrage",
  );
  expect(effectiveKeywords(g.state, host)).not.toContain("interception");
  g.playerOne.attach(shield, intercede);
  const next = roundTrip(g);
  expect(effectiveKeywords(next.state, host)).toContain("interception");
  next.playerOne.detach(shield);
  expect(effectiveKeywords(next.state, host)).not.toContain("interception");
});
