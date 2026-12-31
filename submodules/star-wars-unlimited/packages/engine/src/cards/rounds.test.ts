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

function finishRegroup(g: SwuTestEngine) {
  expect(g.state.phase).toBe("regroup");
  for (const _ of [1, 2]) {
    const choice = g.expectPendingChoice("Resource a card?");
    g.resolveChoice("skip", { as: choice.playerId });
  }
}
function cycle(g: SwuTestEngine) {
  g.pass();
  g.pass();
  finishRegroup(g);
}
describe("CR 1.15, 5 and 8.6 · round boundaries", () => {
  it("a pass permits later actions, while taking initiative yields all future turns until regroup", () => {
    const g = create({
      playerOne: { groundArena: [hmw(116)], deck: 2 },
      playerTwo: { groundArena: [hmw(82), hmw(93)], deck: 2 },
    });
    g.playerOne.pass();
    g.playerTwo.attack(hmw(82), g.playerOne.cardsIn("base")[0]);
    expect(g.activePlayerId).toBe(P1);
    g.playerOne.attack(hmw(116), enemyBase(g));
    g.playerTwo.takeInitiative();
    expect(g.activePlayerId).toBe(P1);
    g.expectFailure(() => g.playerOne.takeInitiative());
    g.playerOne.pass();
    finishRegroup(g);
    expect(g.activePlayerId).toBe(P2);
    expect(g.state.round).toBe(2);
    expect(g.state.phase).toBe("action");
    expect(g.findCard(hmw(116)).exhausted).toBe(false);
    g.playerTwo.takeInitiative();
    expect(g.activePlayerId).toBe(P1);
    g.playerOne.attack(hmw(116), enemyBase(g));
    expect(g.activePlayerId).toBe(P1);
  });
  it("taking initiative directly after a pass ends the phase only after its trigger", () => {
    const g = create({ playerOne: { deck: 2 }, playerTwo: { groundArena: [hmw(168)], deck: 2 } });
    g.playerOne.pass();
    g.playerTwo.takeInitiative();
    expect(g.state.phase).toBe("action");
    g.playerTwo.resolveYes();
    expect(g.state.phase).toBe("regroup");
    expect(enemyBase(g).damage).toBe(3);
    expect(g.findCard("Beast").exhausted).toBe(true);
    finishRegroup(g);
    expect(g.findCard("Beast").exhausted).toBe(false);
  });
  it("resourcing is private, only the correct side gains experience, and ready counts stay in sync", () => {
    const g = create({
      playerOne: { deck: 2 },
      playerTwo: {
        deck: [fixtureCard("secret-deck-card", hmw(134)), hmw(82)],
        groundArena: [ic(89)],
      },
    });
    g.playerOne.pass();
    g.playerTwo.pass();
    expect(g.playerTwo.expectPendingChoice("Resource a card?").options.map((o) => o.id)).toContain(
      "secret-deck-card",
    );
    expect(g.getProjectedState(P1).choice).toBeUndefined();
    expect(JSON.stringify(g.getProjectedState(P1))).not.toContain("secret-deck-card");
    g.playerTwo.resolveChoice("secret-deck-card");
    expect(g.findCard(ic(89)).experience).toBe(1);
    expect(g.findCard("secret-deck-card").exhausted).toBe(true);
    g.playerOne.resolveChoice("skip");
    expect(g.findCard("secret-deck-card")).toMatchObject({ zone: "resource", exhausted: false });
    expect(g.state.players[P2]).toMatchObject({ resources: 1, readyResources: 1 });
    expect(JSON.stringify(g.getProjectedState(P1))).not.toContain("secret-deck-card");
    expect(JSON.stringify(g.getProjectedState(P1))).not.toContain(hmw(134).title);
  });
  it("both bases defeated by a simultaneous failed draw produce a draw", () => {
    const g = create({
      playerOne: { base: damagedCard("p1", hmw(19), 24) },
      playerTwo: { base: damagedCard("p2", hmw(20), 27), deck: 1 },
    });
    g.pass();
    g.pass();
    expect(g.state.phase).toBe("complete");
    expect(g.state.winner).toBe("draw");
    g.expectNoPendingChoices();
    g.expectFailure(() => g.pass());
    expect(g.getProjectedState(P1).winner).toBe("draw");
  });
  it("a lethal attack ends the game before priority passes", () => {
    const g = create({
      playerOne: { groundArena: [hmw(116)] },
      playerTwo: { base: damagedCard("enemy", hmw(22), 28) },
    });
    g.attack(hmw(116), "enemy");
    expect(g.state.winner).toBe(P1);
    expect(g.state.phase).toBe("complete");
    expect(g.state.resolution).toBeUndefined();
    expect(g.state.combat).toBeUndefined();
  });
  it("the same unit starts ready only in the first round", () => {
    const g = create({
      playerOne: {
        resource: 16,
        hand: [fixtureCard("early", hmw(208))],
        deck: [fixtureCard("later", hmw(208)), hmw(116)],
      },
      playerTwo: { deck: 2 },
    });
    g.playCard("early");
    expect(g.findCard("early").exhausted).toBe(false);
    cycle(g);
    g.playCard("later");
    expect(g.findCard("later").exhausted).toBe(true);
  });
  it("automatic ready cannot bypass an upgrade, and a one-time skip expires", () => {
    const g = create({
      playerOne: { resource: 16, hand: [ic(150), hmw(95)], deck: 4 },
      playerTwo: { groundArena: [hmw(82), exhaustedCard("second", hmw(116))], deck: 4 },
    });
    g.playCard(ic(150), { target: hmw(82) });
    expect(g.findCard(hmw(82)).exhausted).toBe(true);
    g.playerTwo.takeInitiative();
    g.playCard(hmw(95));
    g.activateAbility(
      hmw(95),
      hmw(95).abilities!.findIndex((a) => a.kind === "action"),
    );
    g.playerOne.resolveChoice("second");
    expect(g.findCard(hmw(95)).zone).toBe("discard");
    g.pass();
    finishRegroup(g);
    expect(g.findCard("second").exhausted).toBe(true);
    expect(g.findCard(hmw(82)).exhausted).toBe(true);
    cycle(g);
    expect(g.findCard("second").exhausted).toBe(false);
    expect(g.findCard(hmw(82)).exhausted).toBe(true);
  });
  it("regroup abilities resolve before both draws and at the start of the next phase", () => {
    const g = create({
      playerOne: { resource: 16, hand: [hmw(70), hmw(147)], deck: [hmw(90), hmw(116), hmw(82)] },
      playerTwo: { deck: 2 },
    });
    g.playCard(hmw(70));
    g.playerTwo.takeInitiative();
    g.playCard(hmw(147));
    g.pass();
    expect(g.playerOne.cardsIn("hand")).toHaveLength(3);
    expect(g.playerOne.cardsIn("base")[0].damage).toBe(2);
    finishRegroup(g);
    g.playerOne.resolveYes();
    g.playerOne.resolveChoice(g.findCard(hmw(116)).instanceId);
    expect(g.findCard(hmw(116)).zone).toBe("discard");
    expect(g.findCard("Beast").exhausted).toBe(true);
  });
  it("top-card access is limited to the fortified base's controller", () => {
    const g = create({ playerOne: { resource: 16, hand: [hmw(205)], deck: [hmw(90), hmw(82)] } });
    const visible = (id: typeof P1 | typeof P2) =>
      g
        .getProjectedState(id)
        .cards.filter((c) => c.zone === "deck")
        .map((c) => c.title);
    expect(visible(P1)).toEqual([null, null]);
    g.playCard(hmw(205));
    expect(visible(P1)).toEqual([hmw(90).title, null]);
    expect(visible(P2)).toEqual([null, null]);
  });
  it("the Death Star may defeat a base only with 10 or fewer HP left", () => {
    for (const remaining of [10, 11]) {
      const leader = hmw(4);
      const g = create({
        playerOne: { leader, resource: 9, deck: 2 },
        playerTwo: { base: damagedCard("enemy", hmw(19), 30 - remaining), deck: 2 },
      });
      g.activateAbility(
        leader,
        leader.abilities!.findIndex((a) => a.trigger?.event === "epicAction"),
      );
      g.pass();
      g.pass();
      g.playerOne.resolveYes();
      if (remaining === 10) expect(g.state.winner).toBe(P1);
      else {
        expect(g.state.phase).toBe("regroup");
        expect(enemyBase(g).damage).toBe(19);
      }
    }
  });
});
