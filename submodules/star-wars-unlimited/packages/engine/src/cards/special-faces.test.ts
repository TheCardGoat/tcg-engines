import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, exhaustedCard, damagedCard } from "../testing/index.ts";
import { activeAspects, effectivePower } from "../state.ts";
const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];
const grogu = getCardBySetCode("ASH_018");
const palpatine = getCardBySetCode("TWI_017");

describe("Leader faces, requirements and controller restrictions", () => {
  it("Grogu can deploy immediately when a qualifying unit is played and he is ready", () => {
    const g = create({ playerOne: { leader: grogu, resource: 10, hand: [hmw(174)] } });
    g.playerOne.playCard(hmw(174));
    const declined = SwuTestEngine.fromState(JSON.parse(JSON.stringify(g.state)));
    declined.playerOne.resolveNo();
    expect(declined.findCard(grogu).zone).toBe("leader");
    g.playerOne.resolveYes();
    expect(g.findCard(grogu)).toMatchObject({ zone: "groundArena", exhausted: false });
    expect(g.activePlayerId).toBe(P2);
  });
  for (const [label, card, leader] of [
    ["cheap", hmw(82), grogu],
    ["non-unique", hmw(93), grogu],
    ["exhausted", hmw(174), exhaustedCard("grogu", grogu)],
  ] as const) {
    it("Grogu does not deploy when " + label, () => {
      const g = create({ playerOne: { leader, resource: 12, hand: [card] } });
      g.playerOne.playCard(card);
      expect(g.state.pendingChoices).toHaveLength(0);
      expect(g.findCard(grogu).zone).toBe("leader");
    });
  }
  it("Grogu modifies only another friendly unit's combat and only for that attack", () => {
    const g = create({
      activePlayer: P2,
      playerOne: { groundArena: [grogu, hmw(116)] },
      playerTwo: { groundArena: [hmw(82)] },
    });
    expect(effectivePower(g.state, g.findCard(hmw(116)))).toBe(2);
    g.playerTwo.attack(hmw(82), hmw(116));
    expect(g.findCard(hmw(82)).damage).toBe(3);
    expect(effectivePower(g.state, g.findCard(hmw(116)))).toBe(2);
    const solo = SwuTestEngine.fromState(JSON.parse(JSON.stringify(g.state)));
    solo.playerOne.attack(grogu, hmw(82));
    expect(solo.findCard(grogu).damage).toBe(1);
    g.playerOne.attack(hmw(116), hmw(82));
    expect(g.combatDamageTo(hmw(116))).toBe(1);
    expect(effectivePower(g.state, g.findCard(hmw(82)))).toBe(1);
  });
  it("Palpatine can pay the action cost when no eligible friendly unit died", () => {
    const g = create({ playerOne: { leader: palpatine } });
    g.playerOne.expectFailure(() => g.playerOne.activateAbility(palpatine, 1));
    g.playerOne.activateAbility(palpatine);
    expect(g.findCard(palpatine).exhausted).toBe(true);
    expect(g.findCard(palpatine).flipped).toBeFalsy();
    expect(g.playerOne.cardsIn("hand")).toHaveLength(0);
    expect(g.activePlayerId).toBe(P2);
  });
  it("both Chancellor faces retain exhaustion and change the visible name, traits and aspects", () => {
    const g = create({
      activePlayer: P2,
      playerOne: {
        leader: palpatine,
        hasInitiative: true,
        base: damagedCard("home", hmw(19), 5),
        groundArena: [ic(189)],
        resource: 15,
        hand: [ic(178)],
        deck: [hmw(82), hmw(116), hmw(93)],
      },
      playerTwo: { deck: 3, groundArena: [hmw(93)] },
    });
    const leader = g.findCard(palpatine);
    const projected = () =>
      g.getProjectedState(P2).cards.find((c) => c.instanceId === leader.instanceId);
    expect(projected()?.title).toBe("Chancellor Palpatine");
    g.playerTwo.attack(hmw(93), ic(189));
    g.playerOne.activateAbility(palpatine);
    expect(g.playerOne.cardsIn("hand")).toHaveLength(2);
    expect(g.findCard("home").damage).toBe(3);
    expect(projected()).toMatchObject({
      title: "Darth Sidious",
      traits: ["force", "separatist", "sith"],
      hp: null,
      exhausted: true,
    });
    expect(activeAspects(g.state, leader)).toEqual(["cunning", "villainy"]);
    g.playerTwo.pass();
    g.playerOne.pass();
    g.resolveChoice("skip");
    g.resolveChoice("skip");
    const noVillain = SwuTestEngine.fromState(JSON.parse(JSON.stringify(g.state)));
    noVillain.playerOne.activateAbility(palpatine, 1);
    expect(noVillain.findCard(palpatine)).toMatchObject({ flipped: true, exhausted: true });
    expect(enemyBase(noVillain).damage).toBe(0);
    g.playerOne.playCard(ic(178));
    expect(g.state.players[P1].readyResources).toBe(14);
    g.playerTwo.pass();
    g.playerOne.activateAbility(palpatine, 1);
    expect(projected()).toMatchObject({
      title: "Chancellor Palpatine",
      traits: ["republic", "official"],
      hp: null,
      exhausted: true,
    });
    expect(enemyBase(g).damage).toBe(2);
    expect(g.playerOne.cardsIn("groundArena")).toHaveLength(1);
    expect(activeAspects(g.state, leader)).toEqual(["cunning", "heroism"]);
  });
  for (const set of ["SOR_215", "SHD_223"]) {
    it(set + " can attack a unit, not just a base", () => {
      const snap = getCardBySetCode(set);
      const g = create({
        playerOne: { hand: [snap], resource: 4, groundArena: [hmw(116)] },
        playerTwo: { groundArena: [hmw(82)] },
      });
      g.playCard(snap, { target: hmw(116) });
      g.playerOne.resolveYes();
      expect(g.playerOne.expectPendingChoice("Choose a defender").options).toHaveLength(2);
      g.playerOne.resolveChoice(g.findCard(hmw(82)).instanceId);
      expect(g.findCard(hmw(82)).damage).toBe(3);
      expect(enemyBase(g).damage).toBe(0);
      expect(g.findCard(hmw(116)).exhausted).toBe(true);
    });
    it(set + " cannot attack with an opposing unit", () => {
      const snap = getCardBySetCode(set);
      const g = create({
        playerOne: { hand: [snap], resource: 4 },
        playerTwo: { groundArena: [hmw(82)] },
      });
      g.playCard(snap, { target: hmw(82) });
      if (g.state.pendingChoices.length) g.playerOne.resolveYes();
      expect(g.findCard(hmw(82)).exhausted).toBe(false);
      expect(g.playerOne.cardsIn("base")[0].damage).toBe(0);
      expect(g.activePlayerId).toBe(P2);
    });
  }
});
