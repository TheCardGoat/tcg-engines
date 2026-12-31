import { allCards, getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import {
  effectiveHp,
  effectiveKeywords,
  effectivePower,
  effectiveTraits,
  keywordValue,
} from "../state.ts";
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
const keywords = (g: SwuTestEngine, v: ReturnType<typeof hmw>) =>
  effectiveKeywords(g.state, g.findCard(v));
const power = (g: SwuTestEngine, v: ReturnType<typeof hmw>) =>
  effectivePower(g.state, g.findCard(v));
const hp = (g: SwuTestEngine, v: ReturnType<typeof hmw>) => effectiveHp(g.state, g.findCard(v));

describe("Homeworlds and Icons · identify the event's source", () => {
  it("Qui-Gon defeats the attacking unit, sparing the base and uninvolved units", () => {
    const g = create({
      activePlayer: P2,
      playerOne: { resource: 16, hand: [hmw(78)] },
      playerTwo: { groundArena: [hmw(116), hmw(93)] },
    });
    const base = g.playerOne.cardsIn("base")[0];
    g.playerTwo.attack(hmw(116), base);
    g.playerOne.playCard(hmw(78));
    g.playerOne.resolveYes();
    expect(g.findCard(hmw(116)).zone).toBe("discard");
    expect(g.findCard(hmw(78)).zone).toBe("groundArena");
    expect(g.findCard(hmw(93)).zone).toBe("groundArena");
    expect(base).toMatchObject({ zone: "base", damage: 2 });
    expect(g.state.winner).toBeUndefined();
  });
  it("Qui-Gon also falls if the attacker was a leader", () => {
    const leader = hmw(7);
    const g = create({
      activePlayer: P2,
      playerOne: { resource: 16, hand: [hmw(78)] },
      playerTwo: { leader, resource: 6 },
    });
    g.playerTwo.activateAbility(
      leader,
      leader.abilities!.findIndex((a) => a.trigger?.event === "epicAction"),
    );
    g.playerOne.pass();
    g.playerTwo.attack(leader, g.playerOne.cardsIn("base")[0]);
    g.playCard(hmw(78));
    g.playerOne.resolveYes();
    expect(g.findCard(leader).zone).toBe("leader");
    expect(g.findCard(hmw(78)).zone).toBe("discard");
    expect(g.state.phase).toBe("action");
  });
  it("attacking a unit does not count as attacking a base", () => {
    const g = create({
      activePlayer: P2,
      playerOne: { resource: 16, hand: [hmw(78)], groundArena: [hmw(82)] },
      playerTwo: { groundArena: [hmw(116)] },
    });
    g.attack(hmw(116), hmw(82));
    g.playCard(hmw(78));
    g.playerOne.resolveYes();
    expect(g.findCard(hmw(116)).zone).toBe("groundArena");
    expect(g.findCard(hmw(78)).zone).toBe("groundArena");
  });
  it("watching an allied play ignores the opponent's play, and readies only the chosen new unit", () => {
    const g = create({
      playerOne: {
        resource: 16,
        hand: [hmw(216), hmw(116)],
        groundArena: [hmw(115)],
        base: damagedCard("p1", hmw(19), 5),
      },
      playerTwo: { resource: 16, hand: [hmw(82)] },
    });
    g.playCard(hmw(216));
    g.playerTwo.playCard(hmw(82));
    g.expectNoPendingChoices();
    expect(g.findCard("p1").damage).toBe(5);
    g.playerOne.playCard(hmw(116));
    g.playerOne.chooseAbility("Leia Organa");
    g.playerOne.resolveYes();
    expect(g.findCard(hmw(216)).zone).toBe("discard");
    expect(g.findCard(hmw(116)).exhausted).toBe(false);
    expect(g.findCard("p1").damage).toBe(4);
  });
  it("the Tarkin Doctrine distinguishes Law and Fortification, and tests the active leader title", () => {
    const g = create({
      playerOne: { resource: 16, leader: hmw(4), hand: [hmw(206), hmw(112)] },
      playerTwo: { groundArena: [hmw(93)] },
    });
    g.playCard(hmw(206));
    expect(power(g, hmw(93))).toBe(5);
    expect(g.findCard(hmw(93)).exhausted).toBe(false);
    g.playerTwo.pass();
    g.playCard(hmw(112));
    expect(g.findCard(hmw(93)).exhausted).toBe(true);
  });
  it("a named upgrade cannot be activated in hand or twice in the same phase", () => {
    const gun = hmw(172);
    const action = gun.abilities!.findIndex((a) => a.kind === "action");
    const g = create({
      playerOne: { resource: 16, hand: [gun, hmw(82)], deck: [hmw(116)] },
      playerTwo: { groundArena: [hmw(93)] },
    });
    g.expectFailure(() => g.activateAbility(gun, action));
    g.playCard(gun);
    g.playerTwo.takeInitiative();
    g.activateAbility(gun, action);
    g.playerOne.resolveChoice(g.findCard(hmw(116)).instanceId);
    expect(g.findCard(hmw(93)).damage).toBe(2);
    g.expectFailure(() => g.activateAbility(gun, action));
    expect(g.findCard(hmw(82)).zone).toBe("hand");
  });
  it("the friendly Ambush watcher applies before the nested attack, then expires", () => {
    const g = create({
      playerOne: { resource: 16, hand: [hmw(225)], deck: 2 },
      playerTwo: { groundArena: [fixtureCard("target", hmw(82), { shield: 1 })], deck: 2 },
    });
    g.playCard(hmw(225));
    g.playerOne.chooseAbility("Boba Fett");
    g.playerOne.resolveYes();
    expect(g.findCard("target")).toMatchObject({ damage: 2, shield: 0 });
    g.pass();
    g.pass();
    g.resolveChoice("skip");
    g.resolveChoice("skip");
    expect(keywords(g, hmw(225))).toEqual(["ambush"]);
  });
  it("a friendly unit's defeat heals once, and enemy defeats do not count", () => {
    const g = create({
      playerOne: {
        resource: 16,
        base: damagedCard("base", hmw(19), 5),
        hand: [hmw(113)],
        groundArena: [hmw(116), hmw(93)],
      },
      playerTwo: { groundArena: [fixtureCard("strong", hmw(93)), fixtureCard("weak", hmw(82))] },
    });
    g.playCard(hmw(113));
    g.attack("strong", hmw(116));
    g.attack(hmw(93), "weak");
    expect(g.findCard("base").damage).toBe(4);
  });
  it("a reveal checks the top card before the regular regroup draws", () => {
    const g = create({
      playerOne: { resource: 16, hand: [hmw(160)], deck: [hmw(167), hmw(82)] },
      playerTwo: { deck: 2, groundArena: [hmw(93)] },
    });
    g.playCard(hmw(160));
    g.pass();
    g.pass();
    expect(g.findCard(hmw(93)).damage).toBe(1);
    expect(g.findCard(hmw(167)).zone).toBe("hand");
    expect(
      g
        .getProjectedState(P2)
        .publicLog.some((m) => m.type === "effect.reveal" && m.message.includes(hmw(167).title)),
    ).toBe(true);
  });
  it("revealing the top card on attack moves only that card", () => {
    for (const n of [93, 116]) {
      const g = create({ playerOne: { groundArena: [ic(179)], deck: [hmw(n), hmw(82)] } });
      g.attack(ic(179), enemyBase(g));
      expect(g.findCard(hmw(n)).zone).toBe(n === 93 ? "hand" : "discard");
      expect(g.findCard(hmw(82)).zone).toBe("deck");
    }
  });
});
