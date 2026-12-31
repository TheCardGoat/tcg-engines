import { allCards, getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { effectiveTraits } from "../state.ts";
import { P1, P2, SwuTestEngine, fixtureCard, exhaustedCard } from "../testing/index.ts";

const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));

const leaders = allCards.filter(
  (c) => c.cardType === "leader" && (c.setId?.set === "HMW" || c.setId?.set === "IC27"),
);

describe("Face and zone rules in Homeworlds and Icons", () => {
  it("tracks all 26 printed leaders", () => expect(leaders).toHaveLength(26));
  it.each(leaders)(
    "CR 3.4 · $title checks the epic threshold and deploys ready exactly once",
    (leader) => {
      const index = leader.abilities?.findIndex((a) => a.trigger?.event === "epicAction") ?? -1;
      expect(index).toBeGreaterThanOrEqual(0);
      const cost = leader.cost!;
      const short = SwuTestEngine.fromFixture({ playerOne: { leader, resource: cost - 1 } });
      short.expectFailure(() => short.playerOne.activateAbility(leader, index));
      expect(short.findCard(leader).zone).toBe("leader");
      expect(short.state.activePlayer).toBe(P1);

      const game = SwuTestEngine.fromFixture({
        playerOne: { leader, resource: cost, readyResources: 0 },
      });
      game.playerOne.activateAbility(leader, index);
      expect(game.findCard(leader)).toMatchObject({
        zone: leader.arena === "space" ? "spaceArena" : "groundArena",
        exhausted: false,
        playedThisPhase: false,
        epicActionUsed: true,
      });
      expect(game.state.players[P1].resources).toBe(cost);
      expect(game.state.players[P1].readyResources).toBe(0);
      expect(game.state.moveLog.filter((m) => m.type === "move.playCard")).toEqual([]);
    },
  );
  it("CR 3.4.3–6 · deployment after exhaustion, active side, defeat and return", () => {
    const leader = hmw(4);
    const index = leader.abilities!.findIndex((a) => a.trigger?.event === "epicAction");
    const game = SwuTestEngine.fromFixture({
      playerOne: { leader: exhaustedCard("tarkin", leader), resource: 9 },
      playerTwo: { spaceArena: [fixtureCard("fighter", ic(15), { temporaryPower: 11 })] },
    });
    const p = game.playerOne;
    const source = game.findCard(leader);
    expect(source.exhausted).toBe(true);
    expect(effectiveTraits(game.state, source)).toContain("official");
    p.activateAbility(source, index);
    expect(source.exhausted).toBe(false);
    expect(effectiveTraits(game.state, source)).toContain("vehicle");
    expect(effectiveTraits(game.state, source)).not.toContain("official");
    expect(
      game.getProjectedState(P2).cards.find((c) => c.instanceId === source.instanceId)?.title,
    ).toBe("The Death Star");
    game.playerTwo.attack("fighter", source);
    expect(source).toMatchObject({ zone: "leader", exhausted: true, damage: 0 });
    expect(effectiveTraits(game.state, source)).toContain("official");
    expect(game.state.phaseHistory.unitsDefeatedByController[P1]).toBe(1);
    game.expectFailure(() => p.activateAbility(source, index));
  });
  it("CR 1.7 · opponents see the number of exhausted resources without seeing faces or private IDs", () => {
    const game = SwuTestEngine.fromFixture({
      playerOne: {
        resource: [exhaustedCard("hidden-ventress", hmw(135)), hmw(93)],
        hand: [fixtureCard("hidden-order", hmw(82))],
        deck: [fixtureCard("hidden-deck", ic(37))],
      },
    });
    const own = game.getProjectedState(P1);
    expect(own.cards.filter((c) => c.zone === "resource").map((c) => c.title)).toEqual([
      hmw(135).title,
      hmw(93).title,
    ]);
    const other = game.getProjectedState(P2);
    const facedown = other.cards.filter((c) => c.zone === "resource");
    expect(facedown.map((c) => c.exhausted)).toEqual([true, false]);
    for (const c of facedown)
      expect(c).toMatchObject({ title: null, definitionId: null, keywords: [] });
    for (const alias of ["hidden-ventress", "hidden-order", "hidden-deck"])
      expect(JSON.stringify(other)).not.toContain(alias);
  });
  it("CR 6.4 · a triggered ability is not an extra action from a hand or the arena", () => {
    const game = SwuTestEngine.fromFixture({
      playerOne: { hand: [hmw(37)], groundArena: [hmw(86)] },
    });
    for (const def of [hmw(37), hmw(86)]) {
      const ix = def.abilities!.findIndex((a) => a.kind === "triggered");
      expect(ix).toBeGreaterThanOrEqual(0);
      game.expectFailure(() => game.playerOne.activateAbility(def, ix));
    }
    expect(game.state.activePlayer).toBe(P1);
  });
});

const pilots = allCards.filter((c) => c.abilities?.some((a) => a.mayDeployAsPilot));
it("covers the ten Jump to Lightspeed leaders with an optional pilot deployment", () =>
  expect(pilots).toHaveLength(10));
it.each(pilots)(
  "CR 3.4.4a · $title checks the Pilot and Vehicle restrictions before consuming the epic action",
  (leader) => {
    const game = SwuTestEngine.fromFixture({
      playerOne: { leader, resource: leader.cost, groundArena: [hmw(82)], spaceArena: [ic(15)] },
      playerTwo: { spaceArena: [hmw(270)] },
    });
    const ix = leader.abilities!.findIndex((a) => a.mayDeployAsPilot);
    for (const target of [hmw(82), hmw(270)]) {
      game.expectFailure(() => game.activateAbility(leader, ix, { target }));
      expect(game.findCard(leader).epicActionUsed).toBeFalsy();
    }
    game.activateAbility(leader, ix, { target: ic(15) });
    expect(game.findCard(leader).zone).toBe("spaceArena");
    expect(game.findCard(ic(15)).upgrades).toEqual([game.findCard(leader).instanceId]);
    expect(game.findCard(leader).epicActionUsed).toBe(true);
  },
);

it("CR 7.6 · Vader creates his two TIE Fighters only when he deploys as a pilot", () => {
  const vader = getCardBySetCode("JTL_006");
  const ix = vader.abilities!.findIndex((a) => a.mayDeployAsPilot);
  for (const pilot of [false, true]) {
    const game = SwuTestEngine.fromFixture({
      playerOne: { leader: vader, resource: 6, spaceArena: [ic(15)] },
      playerTwo: { leader: hmw(3), resource: 6 },
    });
    const fighters = () =>
      game.playerOne
        .cardsIn("spaceArena")
        .filter((c) => game.state.definitions[c.definitionId].title === "TIE Fighter");
    game.activateAbility(vader, ix, pilot ? { target: ic(15) } : {});
    expect(fighters()).toHaveLength(pilot ? 2 : 0);
    game.playerTwo.activateAbility(
      hmw(3),
      hmw(3).abilities!.findIndex((a) => a.trigger?.event === "epicAction"),
    );
    expect(fighters()).toHaveLength(pilot ? 2 : 0);
  }
});
