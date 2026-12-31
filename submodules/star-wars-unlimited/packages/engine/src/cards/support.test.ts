import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, fixtureCard, damagedCard } from "../testing/index.ts";
import { effectiveKeywords } from "../state.ts";
const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];
const ash = (n: number) => getCardBySetCode("ASH_" + String(n).padStart(3, "0"));
const ground = (g: SwuTestEngine) => g.playerOne.cardsIn("groundArena");

function running(n: number, enemy = hmw(82), attacker = hmw(116)) {
  const g = create({
    playerOne: { resource: 16, hand: [ash(n)], groundArena: [fixtureCard("ally", attacker)] },
    playerTwo: { groundArena: [fixtureCard("defender", enemy)] },
  });
  g.playCard(ash(n));
  g.playerOne.expectPendingChoice("Resolve Support?");
  g.playerOne.resolveYes();
  return g;
}
function againstUnit(n: number, enemy = hmw(82), attacker = hmw(116)) {
  const g = running(n, enemy, attacker);
  g.playerOne.expectPendingChoice("Choose a defender");
  g.playerOne.resolveChoice("defender");
  return g;
}
describe("CR 6.3.1, 7.1.8 and 7.5.20 · Support", () => {
  it("uses a chosen ready unit and legal defender, borrows Raid once, then loses it", () => {
    const g = create({
      playerOne: {
        resource: 16,
        hand: [ash(154)],
        groundArena: [hmw(116), hmw(93), fixtureCard("tired", hmw(82), { exhausted: true })],
      },
      playerTwo: { groundArena: [hmw(82)] },
    });
    g.playCard(ash(154));
    g.playerOne.resolveYes();
    expect(
      g.playerOne
        .expectPendingChoice("Choose an attacker")
        .options.map((o) => o.id)
        .sort(),
    ).toEqual([g.findCard(hmw(116)).instanceId, g.findCard(hmw(93)).instanceId].sort());
    g.resolveChoice(g.findCard(hmw(116)).instanceId);
    g.resolveChoice(enemyBase(g).instanceId);
    expect(enemyBase(g).damage).toBe(3);
    expect(g.findCard(hmw(116)).exhausted).toBe(true);
    expect(g.findCard(hmw(93)).exhausted).toBe(false);
    expect(effectiveKeywords(g.state, g.findCard(hmw(116)))).not.toContain("raid");
    expect(g.activePlayerId).toBe(P2);
  });
  it("a supported attacker may ignore an enemy Sentinel before choosing its defender", () => {
    const g = running(222, ic(41));
    expect(g.expectPendingChoice("Choose a defender").options.map((o) => o.id)).toContain(
      enemyBase(g).instanceId,
    );
    g.resolveChoice(enemyBase(g).instanceId);
    expect(enemyBase(g).damage).toBe(2);
    expect(effectiveKeywords(g.state, g.findCard("ally"))).not.toContain("saboteur");
  });
  it("Red Leader grants access to the other arena for this attack only", () => {
    const g = create({
      playerOne: { resource: 18, hand: [ash(37)], groundArena: [hmw(116)] },
      playerTwo: { spaceArena: [hmw(270)] },
    });
    g.playCard(ash(37));
    g.playerOne.resolveYes();
    g.resolveChoice(g.findCard(hmw(270)).instanceId);
    expect(g.combatDamageTo(hmw(270))).toBe(2);
    expect(g.findCard(hmw(116)).damage).toBe(3);
    expect(g.findCard(hmw(270)).zone).toBe("discard");
  });
  it("the attacker's self reference receives the damage and the base heals", () => {
    const g = create({
      playerOne: {
        resource: 15,
        base: damagedCard("own", hmw(19), 4),
        hand: [ash(59)],
        groundArena: [hmw(116)],
      },
    });
    g.playCard(ash(59));
    g.playerOne.resolveYes();
    g.playerOne.resolveYes();
    expect(g.findCard(ash(59)).damage).toBe(0);
    expect(g.findCard(hmw(116)).damage).toBe(1);
    expect(g.findCard("own").damage).toBe(2);
    expect(enemyBase(g).damage).toBe(2);
  });
  it("only the supported attack gets Carson's first strike", () => {
    const g = againstUnit(202, ic(189));
    expect(g.combatDamageTo("defender")).toBe(2);
    expect(g.findCard("defender").zone).toBe("discard");
    expect(g.findCard("ally").damage).toBe(0);
  });
  it("Scion's temporary HP reduction can make simultaneous combat lethal", () => {
    const g = againstUnit(46, hmw(83));
    expect(g.findCard("defender").zone).toBe("discard");
    // Batcher defends at 3 power before the reduction.
    expect(g.findCard("ally").damage).toBe(2);
  });
  it("Thrawn readies the supported attacker only for a defeated defender", () => {
    for (const enemy of [ic(189), hmw(82)]) {
      const g = againstUnit(33, enemy);
      expect(g.findCard("ally").exhausted).toBe(enemy.id === hmw(82).id);
      expect(g.findCard(ash(33)).exhausted).toBe(true);
    }
  });
  it("the gained When Defeated effect resolves for an attacker that dies in combat", () => {
    const g = againstUnit(50, hmw(93));
    g.playerOne.resolveYes();
    g.resolveChoice("defender");
    expect(g.findCard("ally").zone).toBe("discard");
    expect(g.findCard("defender").temporaryHp).toBe(-2);
    expect(g.findCard(ash(50)).temporaryHp).toBe(0);
  });
  it("a shield counts as an upgrade and Migs damages only the defending unit", () => {
    const g = create({
      playerOne: {
        resource: 15,
        hand: [ash(168)],
        groundArena: [fixtureCard("ally", hmw(116), { shield: 1 })],
      },
      playerTwo: { groundArena: [hmw(93), hmw(82)] },
    });
    g.playCard(ash(168));
    g.playerOne.resolveYes();
    g.resolveChoice(g.findCard(hmw(82)).instanceId);
    expect(g.findCard(hmw(82)).damage).toBe(4);
    expect(g.findCard(hmw(93)).damage).toBe(0);
    expect(g.findCard("ally").shield).toBe(0);
  });
  it("The Great Mothers require actual combat damage to a non-leader", () => {
    for (const shield of [0, 1]) {
      const g = create({
        playerOne: { resource: 18, hand: [ash(101)], groundArena: [hmw(116)] },
        playerTwo: { groundArena: [fixtureCard("target", hmw(82), { shield })] },
      });
      g.playCard(ash(101));
      g.playerOne.resolveYes();
      g.resolveChoice("target");
      expect(g.findCard("target").zone).toBe(shield ? "groundArena" : "discard");
    }
  });
  it("Domesticated Loth-Cat removes enemy Support and Ambush without gaining either", () => {
    const g = create({
      playerOne: { resource: 17, hand: [ash(154), hmw(201)], groundArena: [hmw(116)] },
      playerTwo: { groundArena: [ash(68)] },
    });
    expect(effectiveKeywords(g.state, g.findCard(ash(68)))).toEqual([]);
    g.playCard(ash(154));
    g.expectNoPendingChoices();
    g.playerTwo.pass();
    g.playCard(hmw(201));
    g.expectNoPendingChoices();
    expect(g.findCard(hmw(116)).exhausted).toBe(false);
    expect(ground(g)).toHaveLength(3);
  });
  it("Gideon gains only the listed keywords printed on discarded Imperial units", () => {
    const g = create({
      playerOne: { resource: 9, leader: ash(8), discard: [hmw(201), ash(95), hmw(55)] },
      playerTwo: { groundArena: [hmw(82)] },
    });
    g.activateAbility(
      ash(8),
      ash(8).abilities!.findIndex((a) => a.trigger?.event === "epicAction"),
    );
    expect(effectiveKeywords(g.state, g.findCard(ash(8))).sort()).toEqual(["ambush", "support"]);
    g.playerOne.expectPendingChoice("Resolve Ambush?");
    g.playerOne.resolveNo();
    expect(g.findCard(ash(8)).shield).toBe(0);
  });
});

describe("Support · attack restrictions and effects from each face", () => {
  it("R5-D4 defeats all upgrades on the defender only, before combat damage", () => {
    const g = create({
      playerOne: { resource: 13, hand: [ash(156)], groundArena: [hmw(116)] },
      playerTwo: {
        groundArena: [
          fixtureCard("target", hmw(82), { experience: 2, shield: 1, upgrades: [hmw(190)] }),
          fixtureCard("safe", hmw(93), { shield: 1 }),
        ],
      },
    });
    g.playCard(ash(156));
    g.playerOne.resolveYes();
    g.resolveChoice("target");
    expect(g.findCard("target")).toMatchObject({
      shield: 0,
      experience: 0,
      upgrades: [],
      damage: 2,
    });
    expect(g.findCard("safe").shield).toBe(1);
    expect(g.findCard(hmw(190)).zone).toBe("discard");
  });
  it("Halo gives a Shield to the surviving attacker after an actual defeat", () => {
    const g = againstUnit(223, ic(189));
    expect(g.findCard("ally")).toMatchObject({ shield: 1, damage: 3 });
    expect(g.findCard(ash(223)).shield).toBe(0);
  });
  it("a supported attacker gets phase-long Sentinel only after attacking", () => {
    const g = againstUnit(99);
    expect(effectiveKeywords(g.state, g.findCard("ally"))).toContain("sentinel");
    expect(effectiveKeywords(g.state, g.findCard(ash(99)))).not.toContain("sentinel");
    g.playerTwo.expectFailure(() => g.playerTwo.attack("defender", g.playerOne.cardsIn("base")[0]));
  });
  it("Pershing checks the attacker's remaining HP", () => {
    for (const damage of [1, 2]) {
      const g = create({
        playerOne: {
          resource: 13,
          hand: [ash(72)],
          deck: [hmw(82)],
          groundArena: [damagedCard("ally", hmw(116), damage)],
        },
      });
      g.playCard(ash(72));
      g.playerOne.resolveYes();
      expect(g.findCard(hmw(82)).zone).toBe(damage === 1 ? "hand" : "deck");
    }
  });
  it("the supported attack can exhaust a leader for a temporary power bonus", () => {
    const g = create({
      playerOne: { leader: ash(9), resource: 12, hand: [ash(203)], groundArena: [hmw(116)] },
    });
    g.playCard(ash(203));
    g.playerOne.resolveYes();
    g.playerOne.resolveYes();
    expect(g.findCard(ash(9)).exhausted).toBe(true);
    expect(enemyBase(g).damage).toBe(4);
    expect(g.findCard(hmw(116)).attackPower).toBeUndefined();
  });
  it("the mandatory base damage can go to either base only when upgraded", () => {
    const g = create({
      playerOne: {
        resource: 13,
        hand: [ash(253)],
        groundArena: [fixtureCard("ally", hmw(116), { experience: 1 })],
      },
    });
    g.playCard(ash(253));
    g.playerOne.resolveYes();
    const options = g.playerOne.expectPendingChoice("Choose a target").options;
    const home = g.playerOne.cardsIn("base")[0];
    expect(options.map((o) => o.id).sort()).toEqual(
      [home.instanceId, enemyBase(g).instanceId].sort(),
    );
    g.resolveChoice(home.instanceId);
    expect(home.damage).toBe(2);
    expect(enemyBase(g).damage).toBe(3);
  });
  it("Rukh grants three Advantage tokens on a defeated defender", () => {
    const g = againstUnit(36, ic(189));
    g.playerOne.resolveYes();
    g.resolveChoice("ally");
    expect(g.findCard("ally").upgrades).toHaveLength(3);
    expect(g.findCard(ash(36)).upgrades).toHaveLength(0);
  });
  it("Ahsoka on deployment can only boost a unit below the attacker's power", () => {
    const g = create({
      playerOne: { leader: ash(9), resource: 10, groundArena: [hmw(116), hmw(82)] },
      playerTwo: { groundArena: [hmw(93), ic(189)] },
    });
    g.activateAbility(
      ash(9),
      ash(9).abilities!.findIndex((a) => a.trigger?.event === "epicAction"),
    );
    g.playerOne.resolveYes();
    g.resolveChoice(g.findCard(hmw(116)).instanceId);
    g.resolveChoice(enemyBase(g).instanceId);
    g.playerOne.resolveYes();
    expect(g.findCard(hmw(82)).temporaryPower).toBe(2);
    expect(g.findCard(hmw(116)).temporaryPower).toBe(0);
    expect(g.findCard(ic(189)).temporaryPower).toBe(0);
    expect(enemyBase(g).damage).toBe(2);
  });
  it("Marrok's damage bonus depends on the defending unit and excess damage reaches the base", () => {
    const g = create({
      playerOne: { resource: 12, hand: [ash(241)], groundArena: [hmw(116)] },
      playerTwo: { groundArena: [damagedCard("target", hmw(83), 1)] },
    });
    g.playCard(ash(241));
    g.playerOne.resolveYes();
    g.resolveChoice("target");
    expect(g.findCard("target").zone).toBe("discard");
    expect(enemyBase(g).damage).toBe(2);
  });
});
