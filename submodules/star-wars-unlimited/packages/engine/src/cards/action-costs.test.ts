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

function use(g: SwuTestEngine, definition: ReturnType<typeof hmw>) {
  const ix = definition.abilities!.findIndex((a) => a.trigger?.event === "action");
  expect(ix).toBeGreaterThanOrEqual(0);
  return g.playerOne.activateAbility(definition, ix);
}

describe("CR 6.4 and 7.2 · pay action costs exactly once", () => {
  it("a missing discard or missing resource fails without committing any other cost", () => {
    for (const [held, ready] of [
      [false, 2],
      [true, 1],
    ] as const) {
      const g = create({
        playerOne: {
          leader: hmw(10),
          resource: 2,
          readyResources: ready,
          hand: held ? [hmw(116)] : [],
        },
      });
      const before = structuredClone(g.state);
      g.expectFailure(() => use(g, hmw(10)));
      expect(g.state).toEqual(before);
    }
  });
  it("selecting a discard pays the full price before creating a Beast", () => {
    const g = create({
      playerOne: {
        leader: hmw(10),
        resource: 3,
        hand: [fixtureCard("one", hmw(116)), fixtureCard("two", hmw(116))],
      },
    });
    use(g, hmw(10));
    expect(g.playerOne.expectPendingChoice("Choose a target").options.map((o) => o.id)).toEqual([
      "one",
      "two",
    ]);
    expect(g.playerOne.cardsIn("groundArena")).toHaveLength(0);
    g.playerOne.resolveChoice("two");
    expect(g.findCard("two").zone).toBe("discard");
    expect(g.findCard("one").zone).toBe("hand");
    expect(g.findCard("Beast")).toMatchObject({ zone: "groundArena", exhausted: true });
    expect(g.findCard(hmw(10)).exhausted).toBe(true);
    expect(g.playerOne.cardsIn("resource").filter((r) => r.exhausted)).toHaveLength(2);
    expect(g.state.players[P1].readyResources).toBe(1);
  });
  it("partial payment is not available even with no legal recipient", () => {
    const g = create({ playerOne: { leader: ic(2), resource: 2, readyResources: 0 } });
    g.expectFailure(() => use(g, ic(2)));
    expect(g.findCard(ic(2)).exhausted).toBe(false);
    const h = create({ playerOne: { leader: ic(2), resource: 2 } });
    use(h, ic(2));
    expect(h.state.players[P1].readyResources).toBe(1);
    h.playerTwo.pass();
    h.expectFailure(() => use(h, ic(2)));
    expect(h.state.players[P1].readyResources).toBe(1);
  });
  it("a defeat cost must use a friendly unit, then Vader draws and heals", () => {
    const empty = create({
      playerOne: { leader: ic(1), resource: 1 },
      playerTwo: { groundArena: [hmw(116)] },
    });
    empty.expectFailure(() => use(empty, ic(1)));
    expect(empty.findCard(ic(1)).exhausted).toBe(false);
    const g = create({
      playerOne: {
        leader: ic(1),
        base: damagedCard("base", hmw(20), 4),
        resource: 1,
        deck: [hmw(116)],
        groundArena: [hmw(82)],
      },
    });
    use(g, ic(1));
    expect(g.findCard(hmw(82)).zone).toBe("discard");
    expect(g.findCard("base").damage).toBe(2);
    expect(g.findCard(hmw(116)).zone).toBe("hand");
  });
  it("the two instructions apply to the same legal Creature", () => {
    const g = create({
      playerOne: {
        leader: hmw(12),
        resource: 1,
        groundArena: [
          exhaustedCard("a", hmw(90)),
          exhaustedCard("b", hmw(83)),
          exhaustedCard("c", hmw(82)),
        ],
      },
    });
    use(g, hmw(12));
    expect(g.playerOne.expectPendingChoice().options.map((o) => o.id)).toEqual(["a", "b"]);
    g.playerOne.resolveChoice("b");
    expect(g.findCard("a")).toMatchObject({ damage: 0, exhausted: true });
    expect(g.findCard("b")).toMatchObject({ damage: 1, exhausted: false });
  });
  it("the next eligible target must have no Weakness", () => {
    const g = create({
      playerOne: { leader: hmw(3), resource: 1 },
      playerTwo: { groundArena: [hmw(116)] },
    });
    use(g, hmw(3));
    expect(hp(g, hmw(116))).toBe(3);
    expect(g.findCard(hmw(116)).upgrades).toHaveLength(1);
    const h = create({
      playerOne: { leader: hmw(15) },
      playerTwo: { groundArena: [damagedCard("op", hmw(82), 2)] },
    });
    use(h, hmw(15));
    expect(h.findCard("op").damage).toBe(1);
    expect(hp(h, hmw(82))).toBe(6);
  });
  it("Jabba costs an exhaust and marks one defender, with no permanent buff to it", () => {
    const g = create({
      playerOne: { groundArena: [ic(60), hmw(116)] },
      playerTwo: { groundArena: [fixtureCard("one", hmw(82)), fixtureCard("two", hmw(82))] },
    });
    expect(power(g, hmw(82))).toBe(1);
    use(g, ic(60));
    g.playerOne.resolveChoice("two");
    g.playerTwo.pass();
    g.expectFailure(() => use(g, ic(60)));
    g.attack(hmw(116), "two");
    expect(g.findCard("two").damage).toBe(6);
    expect(g.findCard(hmw(116)).damage).toBe(1);
    expect(power(g, hmw(116))).toBe(2);
  });
});
