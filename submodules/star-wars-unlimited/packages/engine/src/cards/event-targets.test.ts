import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import {
  P1,
  P2,
  SwuTestEngine,
  fixtureCard,
  damagedCard,
  exhaustedCard,
} from "../testing/index.ts";
const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];

import {
  effectiveKeywords,
  effectivePower,
  effectiveHp,
  deckCards,
  isUnitInPlay,
} from "../state.ts";

const choose = (g: SwuTestEngine, definition: ReturnType<typeof ic> | string) =>
  g.playerOne.resolveChoice(g.findCard(definition).instanceId);

describe("HMW and IC27 · events retain their restrictions and controller", () => {
  it("a delayed arena effect is resolved for its owner once even if the opponent passes last", () => {
    const g = create({
      playerOne: { deck: 5, hand: [hmw(54)], resource: 12, groundArena: [hmw(116)] },
      playerTwo: { deck: 5, groundArena: [hmw(82)], spaceArena: [hmw(270)] },
    });
    g.playCard(hmw(54));
    g.resolveChoice("ground");
    expect(g.findCard(hmw(82)).damage).toBe(0);
    g.playerTwo.attack(hmw(270), g.playerOne.cardsIn("base")[0]);
    g.playerOne.pass();
    g.playerTwo.pass();
    for (let round = 0; round < 2; round++) {
      expect(g.findCard(hmw(82)).damage).toBe(3);
      expect(g.findCard(hmw(116)).damage).toBe(0);
      expect(g.findCard(hmw(270)).damage).toBe(0);
      expect(g.state.delayedEffects).toHaveLength(0);
      for (let i = 0; i < 2; i++)
        g.resolveChoice("skip", { as: g.expectPendingChoice("Resource a card?").playerId });
      if (round === 0) {
        g.pass();
        g.pass();
      }
    }
  });
  it("only recent entrants get -4/-4 and defeat is immediate at zero HP", () => {
    const g = create({
      playerOne: { resource: 8, hand: [ic(44)] },
      playerTwo: {
        groundArena: [hmw(82), fixtureCard("new", hmw(116), { playedThisPhase: true })],
      },
    });
    g.playCard(ic(44));
    expect(g.findCard("new").zone).toBe("discard");
    expect(g.findCard(hmw(82)).temporaryHp).toBe(0);
    expect(g.state.phaseHistory.unitsDefeatedByController[P2]).toBe(1);
  });
  it("the chosen player selects the unit but the caster decides whether to defeat it", () => {
    const g = create({
      playerOne: { resource: 10, hand: [hmw(58)] },
      playerTwo: { groundArena: [hmw(82), hmw(116), hmw(9)] },
    });
    g.playCard(hmw(58));
    g.playerOne.resolveChoice("opponent");
    expect(g.getProjectedState(P1).choice).toBeUndefined();
    expect(g.playerTwo.expectPendingChoice("Choose a target").options.map((o) => o.id)).toEqual([
      g.findCard(hmw(82)).instanceId,
      g.findCard(hmw(116)).instanceId,
    ]);
    g.playerTwo.resolveChoice(g.findCard(hmw(82)).instanceId);
    g.playerOne.resolveChoice("yes");
    expect(g.findCard(hmw(82)).zone).toBe("discard");
    expect(
      g.playerTwo
        .cardsIn("groundArena")
        .some((c) => g.state.definitions[c.definitionId].title === "Beast"),
    ).toBe(true);
    expect(g.playerOne.cardsIn("groundArena")).toHaveLength(0);
  });
  it("the owner makes the deck placement decision and returning a unit is not a defeat", () => {
    const g = create({
      playerOne: { resource: 12, hand: [hmw(218)] },
      playerTwo: { groundArena: [hmw(82)], deck: 2 },
    });
    g.playCard(hmw(218));
    g.playerOne.expectFailure(() => g.playerOne.resolveChoice("bottom"));
    g.playerTwo.resolveChoice("bottom");
    expect(deckCards(g.state, P2).at(-1)?.instanceId).toBe(g.findCard(hmw(82)).instanceId);
    expect(g.state.phaseHistory.unitsDefeatedByController[P2]).toBe(0);
    expect(g.getProjectedState(P1).cards.some((c) => c.definitionId === hmw(82).id)).toBe(false);
  });
  it("the opponent may refuse damage, giving the caster exactly three cards", () => {
    for (const refuse of [true, false]) {
      const g = create({
        playerOne: { resource: 12, hand: [ic(185)], deck: 4 },
        playerTwo: { groundArena: [hmw(93)] },
      });
      g.playCard(ic(185));
      g.playerTwo.resolveChoice(refuse ? "no" : "damage");
      expect(g.findCard(hmw(93)).damage).toBe(refuse ? 0 : 7);
      expect(g.playerOne.cardsIn("hand")).toHaveLength(refuse ? 3 : 0);
      expect(g.playerTwo.cardsIn("hand")).toHaveLength(0);
    }
  });
  it("random targets vary with the seed and survive a save and reload", () => {
    const targets = new Set<string>();
    for (const seed of [0, 1, 2, 3, 4, 5]) {
      const g = create({
        seed,
        playerOne: { resource: 8, hand: [hmw(217)], groundArena: [hmw(116)] },
        playerTwo: { groundArena: [hmw(82)], spaceArena: [ic(51)] },
      });
      const copy = SwuTestEngine.fromState(JSON.parse(JSON.stringify(g.state)));
      for (const h of [g, copy]) h.playCard(hmw(217));
      const result = (game: SwuTestEngine) =>
        [hmw(82), ic(51)].map((card) => game.findCard(card).damage);
      expect(result(g)).toEqual(result(copy));
      expect(result(g).reduce((a, b) => a + b, 0)).toBe(3);
      expect(g.findCard(hmw(116)).damage).toBe(0);
      targets.add(result(g).join("-"));
    }
    expect(targets.size).toBe(2);
  });
  it("Breach requires the same arena, and Shields block the excess too", () => {
    for (const shield of [0, 1]) {
      const g = create({
        playerOne: { resource: 8, hand: [hmw(114)], groundArena: [hmw(121)] },
        playerTwo: {
          groundArena: [fixtureCard("target", hmw(116), { shield })],
          spaceArena: [hmw(270)],
        },
      });
      g.playCard(hmw(114));
      expect(enemyBase(g).damage).toBe(shield ? 0 : 3);
      expect(g.findCard("target").zone).toBe(shield ? "groundArena" : "discard");
      expect(g.findCard("target").shield).toBe(0);
      expect(g.findCard(hmw(270)).damage).toBe(0);
      expect(g.findCard(hmw(121)).exhausted).toBe(false);
    }
  });
  it("Volley Fire uses Raid rather than power and a zero does not remove a Shield", () => {
    for (const raid of [true, false]) {
      const g = create({
        playerOne: { resource: 8, hand: [hmw(192)], groundArena: [raid ? hmw(167) : hmw(93)] },
        playerTwo: { groundArena: [fixtureCard("target", hmw(82), { shield: raid ? 0 : 1 })] },
      });
      g.playCard(hmw(192));
      expect(g.findCard("target")).toMatchObject({ shield: raid ? 0 : 1, damage: raid ? 3 : 0 });
    }
  });
  it("Migrate counts complete groups of three, while Easy Prey weakens only the opposing Beast", () => {
    const g = create({ playerOne: { resource: 11, hand: [hmw(150), hmw(237)] } });
    g.playCard(hmw(150));
    expect(g.playerOne.cardsIn("groundArena")).toHaveLength(3);
    g.playerTwo.pass();
    g.playerOne.playCard(hmw(237));
    expect(g.playerOne.cardsIn("groundArena")).toHaveLength(4);
    const prey = g.playerTwo.cardsIn("groundArena").filter((c) => isUnitInPlay(g.state, c));
    expect(prey).toHaveLength(1);
    expect(prey[0].upgrades).toHaveLength(1);
    expect(g.playerOne.cardsIn("groundArena").every((c) => !c.upgrades.length)).toBe(true);
  });
  it("Naboo changes a single target's token count and Sandstorm affects only exhausted enemies in one arena", () => {
    for (const naboo of [true, false]) {
      const g = create({
        playerOne: {
          base: hmw(naboo ? 20 : 19),
          resource: 12,
          hand: [hmw(100), hmw(240)],
          groundArena: [exhaustedCard("friendly", hmw(116))],
        },
        playerTwo: {
          groundArena: [hmw(93), exhaustedCard("other", hmw(82))],
          spaceArena: [exhaustedCard("far", ic(51))],
        },
      });
      g.playCard(hmw(100));
      choose(g, hmw(93));
      expect(g.findCard(hmw(93)).upgrades).toHaveLength(naboo ? 2 : 1);
      g.playerTwo.pass();
      g.playCard(hmw(240));
      g.resolveChoice("ground");
      expect(g.findCard("other").upgrades).toHaveLength(1);
      for (const key of ["far", "friendly"]) expect(g.findCard(key).upgrades).toHaveLength(0);
      expect(g.findCard(hmw(93)).upgrades).toHaveLength(naboo ? 2 : 1);
    }
  });
  it("the Kashyyyk damage requires a matching base but the event is always resourced", () => {
    for (const kashyyyk of [true, false]) {
      const g = create({
        playerOne: {
          base: hmw(kashyyyk ? 21 : 19),
          resource: 8,
          hand: [hmw(151)],
          groundArena: [hmw(116)],
        },
        playerTwo: { groundArena: [hmw(82)] },
      });
      g.playCard(hmw(151));
      expect(g.findCard(hmw(82)).damage).toBe(kashyyyk ? 2 : 0);
      expect(g.findCard(hmw(151))).toMatchObject({ zone: "resource", exhausted: true });
      expect(g.state.players[P1].resources).toBe(9);
    }
  });
  it("a shared trait with the leader qualifies a non-leader, and the base can be chosen for healing", () => {
    for (const match of [true, false]) {
      const g = create({
        playerOne: {
          leader: hmw(9),
          base: damagedCard("home", hmw(19), 5),
          resource: 6,
          hand: [hmw(98)],
          groundArena: [match ? hmw(75) : hmw(82)],
        },
      });
      g.playCard(hmw(98));
      if (match) choose(g, "home");
      expect(g.findCard("home").damage).toBe(match ? 1 : 5);
    }
  });
  it("a combat damage ban is one-way", () => {
    const g = create({
      playerOne: { resource: 6, hand: [ic(55)], groundArena: [hmw(116)] },
      playerTwo: { groundArena: [hmw(82)] },
    });
    g.playCard(ic(55));
    g.playerTwo.attack(hmw(82), hmw(116));
    expect(g.findCard(hmw(82)).damage).toBe(2);
    expect(g.findCard(hmw(116)).damage).toBe(0);
  });
  it("a stat bonus, keyword, heal and conditional defeat use their own targets in printed order", () => {
    const g = create({
      playerOne: {
        resource: 13,
        hand: [ic(46)],
        base: damagedCard("home", hmw(19), 5),
        groundArena: [hmw(116), hmw(93)],
      },
      playerTwo: { groundArena: [hmw(82), damagedCard("weak", hmw(89), 2)] },
    });
    g.playCard(ic(46));
    choose(g, hmw(116));
    expect(effectiveKeywords(g.state, g.findCard(hmw(116)))).toContain("sentinel");
    expect(effectiveHp(g.state, g.findCard(hmw(116)))).toBe(7);
    choose(g, "home");
    expect(g.findCard("home").damage).toBe(2);
    expect(g.findCard("weak").zone).toBe("discard");
    expect(g.findCard(hmw(82)).zone).toBe("groundArena");
  });
  it("Experience and damage use the same unit, in order", () => {
    const g = create({
      playerOne: { resource: 8, hand: [ic(184)], groundArena: [hmw(116), hmw(82)] },
    });
    g.playCard(ic(184));
    choose(g, hmw(116));
    expect(g.findCard(hmw(116))).toMatchObject({ experience: 2, damage: 2 });
    expect(effectivePower(g.state, g.findCard(hmw(116)))).toBe(4);
    expect(g.findCard(hmw(82)).damage).toBe(0);
  });
});
