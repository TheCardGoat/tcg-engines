import { playPrice } from "../play-cost.ts";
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

describe("CR 6.2 · paying for a card", () => {
  it("a repeated icon consumes two sources and the second missing icon costs two", () => {
    const withBoth = create({
      playerOne: { base: hmw(19), leader: hmw(6), hand: [hmw(82)], resource: 2 },
    });
    expect(playPrice(withBoth.state, withBoth.findCard(hmw(82)))).toMatchObject({
      printed: 2,
      penalties: 0,
      due: 2,
    });
    withBoth.playCard(hmw(82));
    expect(withBoth.state.players[P1].readyResources).toBe(0);
    const one = create({
      playerOne: { base: hmw(24), leader: hmw(6), hand: [hmw(82)], resource: 3 },
    });
    expect(playPrice(one.state, one.findCard(hmw(82)))).toMatchObject({
      printed: 2,
      penalties: 2,
      due: 4,
    });
    const before = structuredClone(one.state);
    one.expectFailure(() => one.playCard(hmw(82)));
    expect(one.state).toEqual(before);
  });
  it("Credits are optional, cannot overpay, and selected resources are paid by instance", () => {
    const g = create({
      playerOne: {
        base: hmw(19),
        leader: hmw(6),
        hand: [hmw(82)],
        resource: [fixtureCard("a", hmw(116)), fixtureCard("b", hmw(116))],
        credits: 3,
      },
    });
    for (const payment of [
      { credits: 3 },
      { credits: -1 },
      { credits: 1.5 },
      { exhaust: ["a", "a"] },
      { exhaust: ["b"] },
    ])
      g.expectFailure(() => g.playCard(hmw(82), { payment }));
    g.playCard(hmw(82), { payment: { credits: 1, exhaust: ["b"] } });
    expect(g.state.players[P1]).toMatchObject({ readyResources: 1, resources: 2, credits: 2 });
    expect(g.findCard("b").exhausted).toBe(true);
    expect(g.findCard("a").exhausted).toBe(false);
  });
  it("a Fortify waiver applies on both faces, without waiving unrelated aspects", () => {
    const leader = hmw(4);
    const g = create({
      playerOne: { base: hmw(19), leader, hand: [hmw(126), hmw(116)], resource: 9 },
    });
    expect(playPrice(g.state, g.findCard(hmw(126)))).toMatchObject({ penalties: 0, due: 2 });
    expect(playPrice(g.state, g.findCard(hmw(116)))).toMatchObject({ penalties: 4, due: 6 });
    g.activateAbility(
      leader,
      leader.abilities!.findIndex((a) => a.trigger?.event === "epicAction"),
    );
    g.playerTwo.pass();
    g.playCard(hmw(126));
    expect(g.state.players[P1].readyResources).toBe(7);
  });
  it("a named waiver requires Anakin in discard, not in play", () => {
    for (const zone of ["discard", "groundArena"] as const) {
      const g = create({
        playerOne: { leader: hmw(6), base: hmw(19), [zone]: [ic(78)], hand: [ic(67)] },
      });
      expect(playPrice(g.state, g.findCard(ic(67)))).toMatchObject({
        penalties: zone === "discard" ? 0 : 4,
      });
    }
  });
  it("the third resource cannot be defeated and spent, and the same resource cannot be chosen twice", () => {
    const payment = { defeatResources: ["a", "b"] };
    const g = create({
      playerOne: {
        base: hmw(32),
        leader: hmw(7),
        hand: [hmw(49)],
        resource: ["a", "b", "c", "d", "e"].map((id) => fixtureCard(id, hmw(116))),
      },
    });
    expect(playPrice(g.state, g.findCard(hmw(49)), payment)).toMatchObject({
      discount: 6,
      due: 3,
      canPay: true,
    });
    const before = structuredClone(g.state);
    g.expectFailure(() => g.playCard(hmw(49), { payment: { defeatResources: ["a", "a"] } }));
    g.expectFailure(() =>
      g.playCard(hmw(49), { payment: { ...payment, exhaust: ["a", "d", "e"] } }),
    );
    g.expectFailure(() => g.playCard(hmw(49), { payment: { defeatResources: ["a"] } }));
    expect(g.state).toEqual(before);
    g.playCard(hmw(49), { payment });
    expect(g.state.players[P1]).toMatchObject({ resources: 3, readyResources: 0 });
    expect(g.findCard("a").zone).toBe("discard");
    expect(g.findCard("b").zone).toBe("discard");
  });
  it("only friendly units can be selected to discount the Marauder", () => {
    const g = create({
      playerOne: {
        leader: hmw(9),
        base: hmw(24),
        hand: [hmw(125)],
        resource: 5,
        groundArena: [fixtureCard("unit", hmw(82)), fixtureCard("shield", hmw(116), { shield: 1 })],
      },
      playerTwo: { groundArena: [fixtureCard("enemy", hmw(93))] },
    });
    for (const ids of [["unit", "enemy"], ["unit", "unit"], ["shield"]])
      g.expectFailure(() => g.playCard(hmw(125), { payment: { damageUnits: ids } }));
    expect(g.findCard("shield").shield).toBe(1);
    expect(g.findCard("unit").damage).toBe(0);
    g.playCard(hmw(125), { payment: { damageUnits: ["unit", "shield"] } });
    expect(g.findCard("unit").damage).toBe(1);
    expect(g.findCard("shield")).toMatchObject({ shield: 0, damage: 0 });
  });
  it("adds opponent modifiers before the initiative discount", () => {
    const g = create({
      playerOne: { base: hmw(27), hand: [hmw(184)], resource: 7 },
      playerTwo: { spaceArena: [exhaustedCard("raddus", ic(43))] },
    });
    expect(playPrice(g.state, g.findCard(hmw(184)))).toMatchObject({
      increase: 3,
      discount: 1,
      due: 7,
    });
    g.playCard(hmw(184));
    expect(g.state.players[P1].readyResources).toBe(0);
  });
  it("counts the first three units, floors the cost, and counts each friendly Rebel exactly once", () => {
    const g = create({
      playerOne: {
        base: hmw(24),
        leader: ic(6),
        groundArena: [hmw(145)],
        hand: [hmw(115), hmw(133), hmw(116), hmw(137), hmw(173)],
        resource: 10,
        deck: 2,
      },
    });
    const amounts = [];
    for (const n of [115, 133, 116, 137]) {
      const quote = playPrice(g.state, g.findCard(hmw(n)));
      amounts.push(quote.discount);
      g.playCard(hmw(n));
      if (n === 115) g.playerTwo.takeInitiative();
    }
    expect(amounts).toEqual([1, 2, 3, 0]);
    expect(playPrice(g.state, g.findCard(hmw(173)))).toMatchObject({ discount: 3, due: 1 });
  });
  it("a next-card discount is consumed even if some of the discount was unused", () => {
    const g = create({
      playerOne: {
        base: hmw(32),
        leader: hmw(7),
        hand: [ic(149), hmw(133), hmw(116)],
        resource: 10,
      },
    });
    g.playCard(ic(149));
    g.playerTwo.pass();
    expect(playPrice(g.state, g.findCard(hmw(133)))).toMatchObject({ discount: 9, due: 0 });
    g.playCard(hmw(133));
    expect(playPrice(g.state, g.findCard(hmw(116)))).toMatchObject({ discount: 0, canPay: false });
  });
  it("a reference to Smuggle does not allow the card to smuggle itself", () => {
    const def = allCards.find((c) => c.id === "0505904136")!;
    expect(def.title).toBe("Scanning Officer");
    const g = create({ playerOne: { resource: [def, hmw(116), hmw(82), hmw(93)] } });
    g.expectFailure(() => g.playerOne.smuggle(def));
    expect(g.findCard(def).zone).toBe("resource");
  });
});
