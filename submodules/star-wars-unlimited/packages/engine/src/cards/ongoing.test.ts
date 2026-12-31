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

describe("Homeworlds and Icons · conditional abilities", () => {
  it("a base's trait applies on entry, and Rex ignores new units with abilities", () => {
    const withNaboo = create({
      playerOne: {
        resource: 16,
        base: hmw(20),
        hand: [hmw(84)],
        groundArena: [damagedCard("opee", hmw(90), 2), hmw(141), hmw(116)],
      },
    });
    expect(power(withNaboo, hmw(90))).toBe(7);
    expect(power(withNaboo, hmw(116))).toBe(3);
    withNaboo.playerOne.playCard(hmw(84));
    expect(withNaboo.findCard(hmw(84))).toMatchObject({ shield: 1, exhausted: true });
    const other = create({
      playerOne: {
        resource: 16,
        base: hmw(22),
        hand: [hmw(84)],
        groundArena: [damagedCard("opee", hmw(90), 2), hmw(141)],
      },
    });
    other.playCard(hmw(84));
    expect(power(other, hmw(90))).toBe(5);
    expect(other.findCard(hmw(84)).shield).toBe(0);
    const ally = create({
      playerOne: { resource: 16, base: hmw(22), hand: [hmw(84)], groundArena: [hmw(57)] },
    });
    ally.playCard(hmw(84));
    expect(ally.findCard(hmw(84)).shield).toBe(1);
  });
  it("requires another Wookiee unless Kashyyyk qualifies, and includes the third unit", () => {
    const g = create({
      playerOne: {
        resource: 16,
        base: hmw(22),
        groundArena: [hmw(142), hmw(129)],
        hand: [hmw(133)],
      },
    });
    expect(keywords(g, hmw(142))).not.toContain("sentinel");
    expect(power(g, hmw(129))).toBe(1);
    g.playCard(hmw(133));
    expect(keywords(g, hmw(142))).toContain("sentinel");
    expect(power(g, hmw(129))).toBe(3);
    const k = create({
      playerOne: { base: hmw(21), groundArena: [hmw(142), hmw(131)], spaceArena: [hmw(137)] },
    });
    expect(keywords(k, hmw(131))).toContain("ambush");
    expect(keywords(k, hmw(142))).toContain("sentinel");
    expect(keywords(k, hmw(137))).toContain("sentinel");
  });
  it("tracks the opposing base and opposing Unique units, even across arenas", () => {
    const g = create({
      playerOne: { groundArena: [hmw(74), hmw(104)] },
      playerTwo: { base: damagedCard("base", hmw(21), 15), groundArena: [hmw(82)] },
    });
    expect(keywords(g, hmw(74))).toContain("sentinel");
    expect(keywords(g, hmw(104))).toContain("hidden");
    const negative = create({
      playerOne: { groundArena: [hmw(74), hmw(104), hmw(82)] },
      playerTwo: { base: damagedCard("base", hmw(21), 14), groundArena: [hmw(116)] },
    });
    expect(keywords(negative, hmw(74))).not.toContain("sentinel");
    expect(keywords(negative, hmw(104))).not.toContain("hidden");
  });
  it("recalculates the cost filter as an eligible unit enters the other arena", () => {
    const g = create({ playerOne: { resource: 16, groundArena: [hmw(107)], hand: [hmw(270)] } });
    expect(power(g, hmw(107))).toBe(2);
    g.playCard(hmw(270));
    expect(power(g, hmw(107))).toBe(4);
    const small = create({ playerOne: { groundArena: [hmw(257), hmw(107)] } });
    expect(keywords(small, hmw(257))).toContain("ambush");
  });
  it("copies leader traits outside play, excluding Force", () => {
    const g = create({ playerOne: { leader: hmw(7), deck: [hmw(134)] } });
    const traits = effectiveTraits(g.state, g.findCard(hmw(134)));
    expect(traits).toEqual(expect.arrayContaining(["sith", "imperial", "underworld"]));
    expect(traits).not.toContain("force");
  });
  it("counts aspect icons, ignores leader and base, includes a Fortification", () => {
    const g = create({
      playerOne: {
        resource: 16,
        leader: hmw(8),
        base: hmw(24),
        groundArena: [hmw(138), hmw(116)],
        hand: [hmw(112)],
      },
    });
    expect(keywords(g, hmw(138))).not.toContain("raid");
    g.playCard(hmw(112));
    expect(keywordValue(g.state, g.findCard(hmw(138)), "raid")).toBe(4);
    expect(keywords(g, hmw(116))).toContain("overwhelm");
  });
  it("grants bonuses for the correct arena, trait and aspect only", () => {
    const g = create({
      playerOne: {
        resource: 16,
        groundArena: [hmw(116), hmw(164), hmw(162), ic(83), ic(101), ic(61), hmw(82)],
        spaceArena: [ic(34)],
        hand: [hmw(271)],
      },
    });
    expect(power(g, hmw(164))).toBe(1 + 2 + 3);
    expect(power(g, hmw(116))).toBe(2 + 3);
    expect(hp(g, ic(83))).toBe(7 + 1);
    expect(power(g, ic(61))).toBe((ic(61).power ?? 0) + 1);
    expect(keywords(g, ic(61))).toContain("overwhelm");
    expect(keywords(g, hmw(82))).not.toContain("overwhelm");
    expect(power(g, hmw(82))).toBe(1);
    expect(keywords(g, hmw(116))).toContain("hidden");
    expect(keywords(g, hmw(162))).toContain("hidden");
    expect(keywords(g, hmw(82))).not.toContain("hidden");
    g.playCard(hmw(271));
    expect(power(g, ic(34))).toBe(2 + 3 + 1);
    expect(power(g, hmw(116))).toBe(5);
  });
  it("both bonuses apply at the threshold and only with the correct base", () => {
    const g = create({
      playerOne: { resource: 6, base: hmw(22), groundArena: [hmw(118), hmw(176), hmw(133)] },
    });
    expect(keywords(g, hmw(118))).toEqual(expect.arrayContaining(["ambush", "overwhelm"]));
    expect(keywords(g, hmw(176))).toEqual(expect.arrayContaining(["hidden", "saboteur"]));
    expect(power(g, hmw(133))).toBe(3);
    const h = create({
      playerOne: { resource: 5, base: hmw(20), groundArena: [hmw(118), hmw(176), hmw(133)] },
    });
    expect(keywords(h, hmw(118))).toEqual([]);
    expect(keywords(h, hmw(176))).toEqual([]);
    expect(power(h, hmw(133))).toBe(2);
  });
  it("checks the active leader face before granting Grit or comparing unit counts", () => {
    const g = create({
      playerOne: { leader: hmw(6), resource: 5, groundArena: [damagedCard("ewok", hmw(116), 1)] },
    });
    expect(power(g, hmw(116))).toBe(2);
    g.activateAbility(
      hmw(6),
      hmw(6).abilities!.findIndex((a) => a.trigger?.event === "epicAction"),
    );
    expect(power(g, hmw(116))).toBe(3);
    expect(keywords(g, hmw(6))).not.toContain("grit");
    const h = create({ playerOne: { leader: hmw(8), resource: 5 } });
    h.activateAbility(
      hmw(8),
      hmw(8).abilities!.findIndex((a) => a.trigger?.event === "epicAction"),
    );
    expect(power(h, hmw(8))).toBe(6);
  });
  it("checks ready and undamaged separately and excludes self from a debuff", () => {
    const g = create({ playerOne: { groundArena: [hmw(259), ic(50), hmw(65)] } });
    expect(keywords(g, hmw(259))).toContain("sentinel");
    expect(power(g, hmw(65))).toBe(6);
    expect(hp(g, ic(50))).toBe(3);
    g.attack(hmw(259), enemyBase(g));
    expect(keywords(g, hmw(259))).not.toContain("sentinel");
    const h = create({ playerOne: { groundArena: [damagedCard("guard", ic(50), 1)] } });
    expect(keywords(h, ic(50))).not.toContain("sentinel");
  });
  it("gives Sentinel to the exhausted host only, including an enemy host", () => {
    const g = create({
      playerOne: { resource: 16, hand: [ic(53)] },
      playerTwo: { groundArena: [hmw(82)] },
    });
    g.playCard(ic(53), { target: hmw(82) });
    expect(keywords(g, hmw(82))).not.toContain("sentinel");
    g.playerTwo.attack(hmw(82), g.playerOne.cardsIn("base")[0]);
    expect(keywords(g, hmw(82))).toContain("sentinel");
  });
  it("uses the entry rule on the new source itself and future units", () => {
    for (const onTatooine of [true, false]) {
      const g = create({
        playerOne: { resource: 16, hand: [hmw(234), hmw(82)], base: hmw(onTatooine ? 19 : 20) },
      });
      g.playCard(hmw(234));
      g.playerTwo.takeInitiative();
      g.playCard(hmw(82));
      expect(g.findCard(hmw(234)).exhausted).toBe(!onTatooine);
      expect(g.findCard(hmw(82)).exhausted).toBe(!onTatooine);
    }
    const g = create({ playerOne: { resource: 16, hand: [hmw(208)] } });
    g.playCard(hmw(208));
    expect(g.findCard(hmw(208)).exhausted).toBe(false);
  });
});
