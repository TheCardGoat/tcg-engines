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

describe("CR 6.3 and 7.5 · modified attacks", () => {
  it("a cross-arena declaration changes nothing", () => {
    const g = create({
      playerOne: { groundArena: [hmw(116)] },
      playerTwo: { spaceArena: [hmw(270)] },
    });
    const before = structuredClone(g.state);
    g.expectFailure(() => g.playerOne.attack(hmw(116), hmw(270)));
    expect(g.state).toEqual(before);
  });
  it("Grit does not count damage being dealt simultaneously", () => {
    const g = create({
      playerOne: { groundArena: [hmw(116)] },
      playerTwo: { groundArena: [hmw(90)], base: hmw(20) },
    });
    g.attack(hmw(116), hmw(90));
    expect(g.combatDamageTo(hmw(116))).toBe(5);
    expect(g.findCard(hmw(116))).toMatchObject({ damage: 0, zone: "discard" });
    expect(power(g, hmw(90))).toBe(7);
  });
  it.each([true, false])(
    "defeating the slower unit prevents its strike in both roles · %s",
    (attacking) => {
      const g = create({
        playerOne: { groundArena: [hmw(104)] },
        playerTwo: { groundArena: [ic(142)] },
        activePlayer: attacking ? P2 : P1,
      });
      if (attacking) g.attack(ic(142), hmw(104));
      else g.attack(hmw(104), ic(142));
      expect(g.findCard(ic(142)).zone).toBe("discard");
      expect(g.findCard(hmw(104))).toMatchObject({ damage: 0, zone: "groundArena" });
    },
  );
  it.each([true, false])(
    "an eligible defender activates two effects, and a shield stops excess damage · %s",
    (shield) => {
      const g = create({
        playerOne: { groundArena: [ic(86)] },
        playerTwo: { groundArena: [fixtureCard("defender", hmw(116), { shield: Number(shield) })] },
      });
      g.attack(ic(86), "defender");
      expect(enemyBase(g).damage).toBe(shield ? 0 : 2);
      expect(g.findCard("defender").zone).toBe(shield ? "groundArena" : "discard");
      expect(power(g, ic(86))).toBe(4);
      expect(keywords(g, ic(86))).not.toContain("overwhelm");
      expect(g.state.combat).toBeUndefined();
    },
  );
  it("the threshold does not include a cost 4 unit", () => {
    const g = create({
      playerOne: { groundArena: [ic(86)] },
      playerTwo: { groundArena: [hmw(167)] },
    });
    g.attack(ic(86), hmw(167));
    expect(g.findCard(hmw(167))).toMatchObject({ damage: 4, zone: "groundArena" });
  });
  it("defending in either arena changes counter damage only for this attack", () => {
    const g = create({
      playerOne: { groundArena: [hmw(82)] },
      playerTwo: { groundArena: [hmw(83)] },
    });
    g.attack(hmw(82), hmw(83));
    expect(g.findCard(hmw(82)).damage).toBe(3);
    expect(power(g, hmw(83))).toBe(2);
    const s = create({ playerOne: { spaceArena: [ic(51)] }, playerTwo: { spaceArena: [ic(36)] } });
    s.attack(ic(51), ic(36));
    expect(s.findCard(ic(51)).damage).toBe(3);
    const t = create({
      playerOne: { spaceArena: [hmw(233)] },
      playerTwo: { spaceArena: [ic(51)] },
    });
    t.attack(hmw(233), ic(51));
    expect(t.findCard(hmw(233)).damage).toBe(1);
  });
  it("the enemy ground modifier does not reduce counters or space attacks", () => {
    const g = create({
      playerOne: { groundArena: [hmw(116)], spaceArena: [ic(51)] },
      playerTwo: { spaceArena: [hmw(251)] },
    });
    g.attack(hmw(116), enemyBase(g));
    expect(enemyBase(g).damage).toBe(1);
    expect(power(g, hmw(116))).toBe(2);
    g.playerTwo.takeInitiative();
    g.attack(ic(51), hmw(251));
    expect(g.findCard(hmw(251)).damage).toBe(4);
  });
  it("stacks printed Raid, another unit, a unit upgrade and Fortify exactly once", () => {
    const g = create({
      playerOne: {
        resource: 16,
        leader: hmw(7),
        groundArena: [ic(71), hmw(116)],
        hand: [hmw(190), hmw(126)],
      },
    });
    g.playCard(hmw(190), { target: ic(71) });
    g.playerTwo.takeInitiative();
    g.playCard(hmw(126));
    const unit = g.findCard(ic(71));
    expect(keywordValue(g.state, unit, "raid")).toBe(1 + 1 + 2 + 1);
    // Vader affects cost 3+, so it does not apply to Avar.
    expect(power(g, ic(71))).toBe(1);
    g.attack(ic(71), enemyBase(g));
    expect(enemyBase(g).damage).toBe(6);
    expect(power(g, ic(71))).toBe(1);
  });
  it("the Chieftain counts only other Tuskens and uses their Raid on defense", () => {
    const g = create({
      playerOne: { groundArena: [hmw(82)] },
      playerTwo: { groundArena: [hmw(212), hmw(167), hmw(116)] },
    });
    expect(keywordValue(g.state, g.findCard(hmw(212)), "raid")).toBe(1);
    g.attack(hmw(82), hmw(167));
    expect(g.findCard(hmw(82)).damage).toBe(6);
    expect(power(g, hmw(167))).toBe(3);
  });
  it("upgrades on the base increase both power and healing, not the unit upgrade count", () => {
    const g = create({
      playerOne: {
        resource: 16,
        base: damagedCard("base", hmw(21), 8),
        spaceArena: [hmw(66)],
        hand: [hmw(126), hmw(112)],
      },
    });
    expect(keywords(g, hmw(66))).not.toContain("restore");
    g.playCard(hmw(112));
    g.playerTwo.takeInitiative();
    g.playCard(hmw(126));
    expect(power(g, hmw(66))).toBe(5);
    g.attack(hmw(66), enemyBase(g));
    expect(g.findCard("base").damage).toBe(6);
    expect(enemyBase(g).damage).toBe(6);
  });
  it("Restore values on the same attacker from three sources all heal", () => {
    const g = create({
      playerOne: {
        resource: 16,
        base: damagedCard("base", hmw(20), 9),
        groundArena: [ic(37), hmw(39)],
        hand: [hmw(96)],
      },
    });
    g.playCard(hmw(96), { target: ic(37) });
    g.playerTwo.takeInitiative();
    g.attack(ic(37), enemyBase(g));
    expect(g.findCard("base").damage).toBe(9 - 2 - 2 - 1);
  });
  it.each([0, 2, 4])("counts only exhausted resources with %i ready", (readyResources) => {
    const g = create({ playerOne: { resource: 4, readyResources, groundArena: [hmw(117)] } });
    expect(keywords(g, hmw(117)).includes("overwhelm")).toBe(readyResources === 0);
    g.attack(hmw(117), enemyBase(g));
    expect(enemyBase(g).damage).toBe(4 - readyResources);
  });
  it("a damaged attacker gains Saboteur before declaring and Raid during the attack", () => {
    const g = create({
      playerOne: { groundArena: [damagedCard("attacker", ic(103), 1)] },
      playerTwo: { groundArena: [ic(50)] },
    });
    g.attack("attacker", enemyBase(g));
    expect(enemyBase(g).damage).toBe(6);
    const plain = create({
      playerOne: { groundArena: [ic(103)] },
      playerTwo: { groundArena: [ic(50)] },
    });
    plain.expectFailure(() => plain.attack(ic(103), enemyBase(plain)));
  });
});
