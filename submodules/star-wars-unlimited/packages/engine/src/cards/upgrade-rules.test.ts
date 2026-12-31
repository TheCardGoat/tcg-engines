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

describe("CR 3.6 · upgrade conditions", () => {
  it("a Vehicle or unit with power above three is ineligible, even after a power modifier", () => {
    for (const entry of [hmw(270), hmw(90), fixtureCard("big", hmw(116), { experience: 2 })]) {
      const g = create({ playerOne: { hand: [hmw(235)], resource: 4, groundArena: [entry] } });
      const before = structuredClone(g.state);
      g.expectFailure(() =>
        g.playCard(hmw(235), { target: g.playerOne.cardsIn("groundArena")[0] }),
      );
      expect(g.state).toEqual(before);
    }
    const g = create({
      playerOne: {
        hand: [hmw(235)],
        resource: 3,
        groundArena: [fixtureCard("exact", hmw(116), { experience: 1 })],
      },
    });
    g.playCard(hmw(235), { target: "exact" });
    expect(power(g, hmw(116))).toBe(5);
  });
  it("Chewbacca's Bowcaster resources the top card only for the named host", () => {
    for (const n of [117, 116]) {
      const g = create({
        playerOne: { hand: [hmw(127)], resource: 10, deck: [hmw(93)], groundArena: [hmw(n)] },
      });
      g.playCard(hmw(127), { target: hmw(n) });
      expect(g.findCard(hmw(93)).zone).toBe(n === 117 ? "resource" : "deck");
      expect(g.state.players[P1].resources).toBe(n === 117 ? 11 : 10);
    }
  });
  it("checks the host's trait, not an unrelated ally", () => {
    const g = create({
      playerOne: { hand: [hmw(191), hmw(38)], resource: 14, groundArena: [hmw(116), hmw(90)] },
    });
    g.playCard(hmw(191), { target: hmw(90) });
    expect(keywords(g, hmw(90))).toContain("grit");
    expect(keywords(g, hmw(116))).not.toContain("grit");
    g.playerTwo.pass();
    g.playCard(hmw(38), { target: hmw(116) });
    expect(
      g.playerOne.cardsIn("groundArena").filter((c) => c.definitionId === hmw(116).id),
    ).toHaveLength(1);
    expect(
      g.playerOne
        .cardsIn("groundArena")
        .some((c) => g.state.definitions[c.definitionId].title === "Beast"),
    ).toBe(false);
    const h = create({ playerOne: { hand: [hmw(38)], resource: 7, groundArena: [hmw(90)] } });
    h.playCard(hmw(38), { target: hmw(90) });
    expect(h.findCard("Beast").zone).toBe("groundArena");
  });
  it("the threshold applies to a single damage event and consumes the Fortification", () => {
    const g = create({
      playerOne: { hand: [hmw(81)], resource: 6, deck: [hmw(82)] },
      playerTwo: { groundArena: [hmw(116), hmw(93)] },
    });
    g.playCard(hmw(81));
    g.playerTwo.attack(hmw(116), g.playerOne.cardsIn("base")[0]);
    expect(g.findCard(hmw(81)).zone).toBe("base");
    g.playerOne.pass();
    g.playerTwo.attack(hmw(93), g.playerOne.cardsIn("base")[0]);
    expect(g.findCard(hmw(81)).zone).toBe("discard");
    expect(g.playerOne.cardsIn("base")[0].damage).toBe(2);
    expect(g.findCard(hmw(82)).zone).toBe("hand");
  });
  it("granted attack and defeat triggers belong to the controller of the original host", () => {
    const g = create({
      playerOne: { hand: [ic(85)], resource: 6, groundArena: [hmw(93), hmw(116)] },
      playerTwo: { groundArena: [hmw(82), hmw(83)] },
    });
    g.playCard(ic(85), { target: hmw(82) });
    g.attack(hmw(82), g.playerOne.cardsIn("base")[0]);
    expect(g.findCard(hmw(83)).experience).toBe(1);
    g.attack(hmw(93), hmw(82));
    expect(g.findCard(hmw(82)).zone).toBe("discard");
    expect(g.findCard(ic(85)).zone).toBe("discard");
    expect(g.findCard(hmw(83)).experience).toBe(2);
    expect(g.findCard(hmw(116)).experience).toBe(0);
  });
  it("the host's controller discards before the attack even when the opponent owns the upgrade", () => {
    const g = create({
      playerOne: { hand: [ic(111), hmw(116)], resource: 6 },
      playerTwo: { groundArena: [hmw(82)], hand: [hmw(93), hmw(90)] },
    });
    g.playCard(ic(111), { target: hmw(82) });
    g.attack(hmw(82), g.playerOne.cardsIn("base")[0]);
    g.playerTwo.expectPendingChoice("Choose a target");
    expect(g.getProjectedState(P1).choice).toBeUndefined();
    g.playerTwo.resolveChoice(g.findCard(hmw(93)).instanceId);
    expect(g.findCard(hmw(93)).zone).toBe("discard");
    expect(g.findCard(hmw(116)).zone).toBe("hand");
  });
  it("putting a discard on top is independent of fixture insertion order and survives serialization", () => {
    const g = create({
      playerOne: {
        hand: [hmw(37)],
        resource: 6,
        deck: [hmw(116), hmw(90)],
        discard: [hmw(82), hmw(93)],
      },
      playerTwo: { deck: 2 },
    });
    g.playCard(hmw(37));
    g.playerTwo.pass();
    g.activateAbility(
      hmw(37),
      hmw(37).abilities!.findIndex((a) => a.kind === "action"),
    );
    expect(g.playerOne.cardsIn("deck")[0].definitionId).toBe(hmw(82).id);
    const restored = SwuTestEngine.fromState(JSON.parse(JSON.stringify(g.state)));
    restored.pass();
    restored.pass();
    expect(restored.findCard(hmw(82)).zone).toBe("hand");
    expect(restored.findCard(hmw(90)).zone).toBe("deck");
  });
  it("revealed traits and aspects refer to the real host, including an opponent's", () => {
    const g = create({
      playerOne: {
        hand: [hmw(148), hmw(264)],
        deck: [hmw(162)],
        groundArena: [hmw(116)],
        resource: 14,
      },
      playerTwo: { groundArena: [hmw(167)] },
    });
    g.playCard(hmw(148), { target: hmw(116) });
    expect(g.findCard(hmw(162)).zone).toBe("hand");
    g.playerTwo.pass();
    g.playCard(hmw(264), { target: hmw(167) });
    expect(g.findCard(hmw(167)).shield).toBe(1);
    expect(g.findCard(hmw(116)).shield).toBe(0);
  });
});
