import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, fixtureCard, exhaustedCard } from "../testing/index.ts";
import { createInitialState, deckCards } from "../state.ts";
const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];

function setup(base = hmw(19), leader = ic(6), pinned = true) {
  const deckIds = Array.from({ length: 32 }, (_, i) => hmw(70 + i).id);
  return SwuTestEngine.fromState(
    createInitialState({
      id: "setup",
      seed: 761,
      ...(pinned && { firstPlayer: P1 }),
      players: {
        "player-one": { name: "A", deck: { baseId: base.id, leaderId: leader.id, deckIds } },
        "player-two": { name: "B", deck: { baseId: hmw(20).id, leaderId: hmw(7).id, deckIds } },
      },
    }),
  );
}
function resource(g: SwuTestEngine) {
  const playerId = g.activePlayerId;
  const cardIds = g
    .cardsIn("hand", playerId)
    .slice(0, 2)
    .map((c) => c.instanceId);
  return g.exec({ type: "openingResources", playerId, cardIds: [cardIds[0], cardIds[1]] });
}
function skipBoth(g: SwuTestEngine) {
  for (let i = 0; i < 2; i++) {
    const choice = g.expectPendingChoice("Resource a card?");
    expect(choice.playerId).toBe(g.activePlayerId);
    g.resolveChoice("skip");
  }
}
const deck = [hmw(116), hmw(93), hmw(82), hmw(270)];
describe("Setup · CR 5.2", () => {
  it("a seeded draw allows the chosen player to let the other player go first", () => {
    const g = setup(hmw(20), hmw(7), false);
    const picker = g.activePlayerId,
      other = picker === P1 ? P2 : P1;
    expect(g.getProjectedState(P1).setupStep).toBe("initiative");
    g.expectFailure(() => g.playerOne.pass());
    g.exec({ type: "startGame", playerId: picker, giveInitiative: true });
    expect(g.activePlayerId).toBe(other);
    expect(g.state.players[other].hasInitiative).toBe(true);
    expect(g.state.players[picker].hasInitiative).toBe(false);
    g.expectFailure(() => g.exec({ type: "mulligan", playerId: picker }));
    g.exec({ type: "keepHand", playerId: other });
    g.exec({ type: "mulligan", playerId: picker });
    expect(g.activePlayerId).toBe(other);
    resource(g);
    resource(g);
    expect(g.state.phase).toBe("action");
    expect(g.activePlayerId).toBe(other);
    g.exec({ type: "pass", playerId: other });
    expect(g.activePlayerId).toBe(picker);
  });
  for (const [title, base, leader, count] of [
    ["Luke Skywalker", hmw(19), ic(6), 8],
    ["Colossus", getCardBySetCode("JTL_021"), hmw(7), 5],
  ] as const) {
    it(title + " adjusts both draws and each player resources two different cards", () => {
      const g = setup(base, leader);
      g.expectFailure(() => g.exec({ type: "startGame", playerId: P1, giveInitiative: true }));
      g.exec({ type: "startGame", playerId: P1 });
      const first = g.playerOne.cardsIn("hand").map((c) => c.instanceId);
      expect(first).toHaveLength(count);
      expect(first).not.toEqual(Array.from({ length: count }, (_, i) => P1 + "-" + (i + 3)));
      expect(g.playerTwo.cardsIn("hand")).toHaveLength(6);
      const seen = g
        .getProjectedState(P2)
        .cards.filter((c) => c.controller === P1 && c.zone === "hand");
      expect(seen).toHaveLength(count);
      expect(seen.every((c) => !c.definitionId && c.instanceId.startsWith("hidden-"))).toBe(true);
      g.expectFailure(() => resource(g));
      g.exec({ type: "mulligan", playerId: P1 });
      expect(g.playerOne.cardsIn("hand")).toHaveLength(count);
      expect(g.playerOne.cardsIn("hand").map((c) => c.instanceId)).not.toEqual(first);
      expect(deckCards(g.state, P1)).toHaveLength(32 - count);
      g.expectFailure(() => g.exec({ type: "mulligan", playerId: P1 }));
      g.exec({ type: "keepHand", playerId: P2 });
      g.expectFailure(() => g.exec({ type: "mulligan", playerId: P1 }));
      const own = g.playerOne.cardsIn("hand")[0].instanceId;
      const enemy = g.playerTwo.cardsIn("hand")[0].instanceId;
      for (const ids of [
        [own, own],
        [own, enemy],
      ] as const)
        g.expectFailure(() => g.exec({ type: "openingResources", playerId: P1, cardIds: ids }));
      expect(g.state.players[P1].resources).toBe(0);
      resource(g);
      resource(g);
      expect(g.state.players[P1]).toMatchObject({ readyResources: 2, resources: 2 });
      expect(g.playerOne.cardsIn("hand")).toHaveLength(count - 2);
      expect(g.playerTwo.cardsIn("hand")).toHaveLength(4);
      expect(g.state.phase).toBe("action");
      expect(g.activePlayerId).toBe(P1);
      expect(g.pendingChoice).toBeUndefined();
      g.expectFailure(() => g.exec({ type: "keepHand", playerId: P1 }));
    });
  }
  it("Nabat Village has no mulligan and returns three in the chosen order after both players resource", () => {
    const g = setup(getCardBySetCode("JTL_028"), hmw(7));
    g.exec({ type: "startGame", playerId: P1 });
    expect(g.playerOne.cardsIn("hand")).toHaveLength(9);
    g.expectFailure(() => g.exec({ type: "mulligan", playerId: P1 }));
    g.exec({ type: "keepHand", playerId: P1 });
    g.exec({ type: "keepHand", playerId: P2 });
    resource(g);
    expect(g.pendingChoice).toBeUndefined();
    resource(g);
    const ids = g.playerOne.cardsIn("hand").map((c) => c.instanceId);
    const selected = [ids[3], ids[0], ids[1]];
    expect(g.getProjectedState(P2).choice).toBeUndefined();
    g.expectFailure(() => g.playerOne.pass());
    for (const id of selected) g.playerOne.resolveChoice(id);
    expect(g.playerOne.cardsIn("hand")).toHaveLength(4);
    expect(
      deckCards(g.state, P1)
        .slice(-3)
        .map((c) => c.instanceId),
    ).toEqual(selected);
    g.playerOne.pass();
    g.playerTwo.pass();
    skipBoth(g);
    expect(g.pendingChoice).toBeUndefined();
  });
});
describe("Continuous effects and regroup", () => {
  it("Count Dooku's opponent selects one exhausted unit per arena; Holdo draws three", () => {
    const g = create({
      playerOne: { deck, hand: [ic(148)], groundArena: [exhaustedCard("a", ic(38))], resource: 14 },
      playerTwo: {
        deck,
        groundArena: [exhaustedCard("b", hmw(82)), fixtureCard("c", hmw(116))],
        spaceArena: [exhaustedCard("d", hmw(270)), exhaustedCard("e", ic(15))],
      },
    });
    g.playerOne.playCard(ic(148));
    g.playerOne.resolveChoice("yes");
    g.playerOne.resolveChoice(g.findCard("c").instanceId);
    expect(g.findCard("c").exhausted).toBe(true);
    g.playerTwo.pass();
    g.playerOne.pass();
    skipBoth(g);
    expect(g.playerOne.cardsIn("hand")).toHaveLength(3);
    expect(g.playerTwo.cardsIn("hand")).toHaveLength(2);
    for (const id of ["b", "e"]) {
      const choice = g.playerTwo.expectPendingChoice("Choose a unit to ready");
      expect(choice.options).toHaveLength(2);
      expect(g.getProjectedState(P1).choice).toBeUndefined();
      g.playerTwo.resolveChoice(g.findCard(id).instanceId);
    }
    for (const id of ["a", "b", "e"]) expect(g.findCard(id).exhausted).toBe(false);
    for (const id of ["c", "d"]) expect(g.findCard(id).exhausted).toBe(true);
    expect(g.findCard(ic(148)).exhausted).toBe(false);
    expect(g.state.round).toBe(2);
  });
  it("Hijacked AT-ST skips exactly one regroup and Victor Squadron enters ready", () => {
    const g = create({
      playerOne: { resource: 20, hand: [hmw(121), hmw(203)], deck },
      playerTwo: { deck },
    });
    g.playerOne.playCard(hmw(121));
    g.playerTwo.pass();
    g.playerOne.playCard(hmw(203));
    expect(g.findCard(hmw(203)).exhausted).toBe(false);
    g.playerTwo.pass();
    g.playerOne.pass();
    skipBoth(g);
    expect(g.findCard(hmw(121)).exhausted).toBe(true);
    g.pass();
    g.pass();
    skipBoth(g);
    expect(g.findCard(hmw(121)).exhausted).toBe(false);
  });
  it("The First Legion removes a trait in the opponent's hand and arena only for one phase", () => {
    const g = create({
      playerOne: { groundArena: [hmw(108), hmw(93)], deck },
      playerTwo: { hand: [hmw(121)], spaceArena: [hmw(270)], deck },
    });
    g.playerOne.attack(hmw(108), enemyBase(g).instanceId);
    const choice = g.expectPendingChoice("Name a Trait");
    expect(choice.options.map((o) => o.id)).toContain("vehicle");
    g.resolveChoice("vehicle");
    const traits = (who: typeof P1 | typeof P2, title: string) =>
      g
        .getProjectedState(who)
        .cards.find((c) => c.title === title && c.controller === who && c.zone !== "resource")
        ?.traits;
    expect(traits(P2, hmw(121).title)).not.toContain("vehicle");
    expect(traits(P2, hmw(270).title)).not.toContain("vehicle");
    expect(traits(P1, hmw(93).title)).toContain("vehicle");
    g.pass();
    g.pass();
    skipBoth(g);
    expect(traits(P2, hmw(121).title)).toContain("vehicle");
    expect(traits(P2, hmw(270).title)).toContain("vehicle");
  });
});
