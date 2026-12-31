import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const guard = "ogn-219-298",
  consult = "ogn-083-298",
  future = "ogn-115-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-280-298", "ogn-280-298"],
  );
}
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1", energy = true) {
  const cost = getGameplayCard(cardId).cost;
  if (energy) game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
}
function settle(game: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = game.state;
    if (s.winner || s.prompt || !s.chain.length) return;
    game.pass();
  }
  throw new Error("Chain did not settle");
}
// Origins FAQ questions 29–36, reconciled with current Core 108.3, 170.6, 354, 432.
// https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-faq/
// https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf
describe("Origins FAQ: capacity, burnout, and Champion departures", () => {
  it("drawing beyond ten cards neither caps the hand nor discards at turn end", () => {
    const game = setup({ hand: [consult, ...Array<string>(10).fill(guard)] });
    fund(game, consult);
    game.act("p1", { type: "play", card: game.id("p1", consult) });
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(12);
    game.act("p1", { type: "endTurn" });
    expect(game.state.players.p1.hand).toHaveLength(12);
    game.act("p2", { type: "endTurn" });
    expect(game.state.players.p1.hand).toHaveLength(13);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.filter((e) => e.type === "discarded")).toEqual([]);
  });
  it.each(["p1:base", "battlefield:0"] as const)(
    "plays a twenty-fifth unit at %s without a location capacity limit",
    (location) => {
      const game = setup({
        hand: [guard],
        board: Array.from({ length: 24 }, () => ({ cardId: guard, location })),
      });
      const id = game.id("p1", guard, "hand");
      fund(game, guard);
      game.act("p1", { type: "play", card: id, location });
      expect(game.ids("p1", guard, "board")).toHaveLength(25);
      expect(
        game.ids("p1", guard, "board").every((id) => game.state.cards[id].location === location),
      ).toBe(true);
      expect(game.state.prompt).toBeUndefined();
    },
  );
  it("an empty Main Deck does not burn out until an instruction needs a card", () => {
    const game = setup({ hand: [guard], deck: [] });
    fund(game, guard);
    game.act("p1", { type: "play", card: game.id("p1", guard, "hand") });
    expect(game.state.winner).toBeUndefined();
    expect(game.state.players.p2.points).toBe(0);
    expect(game.state.events.some((e) => e.type === "burnout")).toBe(false);
    game.act("p1", { type: "endTurn" });
    game.act("p2", { type: "endTurn" });
    expect(game.state.winner).toBe("p2");
    expect(game.state.players.p2.points).toBe(8);
  });
  it("a multi-card draw uses the last deck card, burns out once, then finishes from recycled trash", () => {
    const game = setup({ hand: [consult], deck: [guard], trash: ["ogn-049-298", "ogn-052-298"] });
    const original = game.state.players.p1.deck[0],
      recycled = game.state.players.p1.trash;
    fund(game, consult);
    const spell = game.id("p1", consult, "hand");
    game.act("p1", { type: "play", card: spell });
    settle(game);
    expect(game.state.players.p1.hand[0]).toBe(original);
    expect(game.state.players.p1.hand).toHaveLength(2);
    expect(new Set([...game.state.players.p1.deck, game.state.players.p1.hand[1]])).toEqual(
      new Set(recycled),
    );
    expect(game.state.players.p1.trash).toEqual([spell]);
    expect(game.state.players.p2.points).toBe(1);
    expect(game.state.events.filter((e) => e.type === "burnout")).toHaveLength(1);
    expect(game.state.winner).toBeUndefined();
  });
  it("a resolving draw spell cannot recycle itself to avert repeated empty-trash burnout", () => {
    const game = setup({ hand: [consult], deck: [], trash: [] });
    fund(game, consult);
    game.act("p1", { type: "play", card: game.id("p1", consult, "hand") });
    settle(game);
    expect(game.state.winner).toBe("p2");
    expect(game.state.players.p2.points).toBe(8);
    expect(game.state.players.p1.hand).toHaveLength(0);
    expect(game.state.events.filter((e) => e.type === "burnout")).toHaveLength(8);
  });
  it("Mobilize's explicit fallback draws when no rune can be channeled without a burnout penalty", () => {
    const mobilize = "ogn-134-298",
      game = setup({ hand: [mobilize], runeDeck: [] });
    fund(game, mobilize);
    game.act("p1", { type: "play", card: game.id("p1", mobilize) });
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.players.p2.points).toBe(0);
    expect(game.state.events.some((e) => e.type === "burnout")).toBe(false);
  });
  it.each(["death", "return"] as const)(
    "a played Chosen Champion goes to its ordinary destination after %s",
    (departure) => {
      const vi = "ogn-036-298",
        spell = departure === "death" ? "ogn-229-298" : "ogn-104-298";
      const game = setup({ champion: vi, hand: [spell] }),
        id = game.id("p1", vi, "champion");
      fund(game, vi);
      game.act("p1", { type: "play", card: id });
      expect(game.state.cards[id].zone).toBe("board");
      fund(game, spell);
      game.act("p1", { type: "play", card: game.id("p1", spell), targets: [[id]] });
      settle(game);
      expect(game.state.cards[id]).toMatchObject({
        zone: departure === "death" ? "trash" : "hand",
        owner: "p1",
        controller: "p1",
      });
      expect(Object.values(game.state.cards).some((c) => c.zone === "champion")).toBe(false);
      if (departure === "death")
        expect(game.attempt("p1", { type: "play", card: id }).ok).toBe(false);
      else {
        fund(game, vi);
        game.act("p1", { type: "play", card: id });
        expect(game.state.cards[id].zone).toBe("board");
      }
    },
  );
});

describe("Origins FAQ: Promising Future turn order and pending plays", () => {
  it.each([false, true])(
    "queues the turn player's spell last and resolves it first when Future is stolen=%s",
    (stolen) => {
      const drawFour = "ogn-114-298",
        rebuttal = "ogn-080-298";
      const deck = () => [drawFour, ...Array<string>(8).fill(guard)];
      const game = setup(
        { hand: [future], deck: deck() },
        { hand: stolen ? [rebuttal] : [], deck: deck() },
      );
      const parent = game.id("p1", future, "hand"),
        first = game.state.players.p1.deck[0],
        second = game.state.players.p2.deck[0];
      fund(game, future);
      game.act("p1", { type: "play", card: parent });
      if (stolen) {
        game.pass();
        fund(game, rebuttal, "p2");
        game.act("p2", { type: "play", card: game.id("p2", rebuttal), targets: [[parent]] });
        settle(game);
        if (game.state.prompt?.type === "spellChoices") {
          game.act("p2", { type: "keepChoices" });
          settle(game);
        }
      } else settle(game);
      expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player: "p1" });
      game.act("p1", { type: "chooseCards", cards: [first] });
      expect(game.state.cards[first].zone).toBe("banished");
      expect(
        projectGame(game.state, "p2").cards.some((c) => c.id === first && c.cardId === drawFour),
      ).toBe(true);
      expect(game.state.prompt).toMatchObject({ type: "inspectDeck", player: "p2" });
      game.act("p2", { type: "chooseCards", cards: [second] });
      expect(game.state.cards[parent].zone).toBe("trash");
      expect(game.state.pendingPlays?.map((p) => p.card)).toEqual([second, first]);
      expect(game.attempt("p1", { type: "play", card: first }).ok).toBe(false);
      fund(game, drawFour, "p2", false);
      game.act("p2", { type: "play", card: second });
      expect(game.state.chain.map((item) => item.spell)).toEqual([second]);
      expect(game.attempt("p2", { type: "pass" }).ok).toBe(false);
      fund(game, drawFour, "p1", false);
      const action = { type: "play" as const, card: first };
      const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
      expect(restored.ok).toBe(true);
      game.act("p1", action);
      if (restored.ok)
        expect(JSON.parse(JSON.stringify(restored.state))).toEqual(
          JSON.parse(JSON.stringify(game.state)),
        );
      expect(game.state.chain.map((item) => item.spell)).toEqual([second, first]);
      const eventCount = game.state.events.length;
      settle(game);
      expect(
        game.state.events
          .slice(eventCount)
          .filter((e) => e.type === "draw")
          .map((e) => e.player),
      ).toEqual([...Array<string>(4).fill("p1"), ...Array<string>(4).fill("p2")]);
      expect(game.state.players.p1.hand).toHaveLength(4);
      expect(game.state.players.p2.hand).toHaveLength(4);
    },
  );
});

describe("Origins FAQ: banishment staging and retained costs", () => {
  const patron = "ogn-208-298";
  it("Baited Hook leaves its selected unit banished when its mandatory sacrifice cannot be paid", () => {
    const hook = "ogn-242-298";
    const game = setup({
      board: [{ cardId: hook }, { cardId: guard, buff: 1 }],
      deck: [patron, guard],
    });
    const victim = game.id("p1", guard, "board"),
      selected = game.state.players.p1.deck[0],
      rest = game.state.players.p1.deck[1];
    game.energy("p1", 1);
    game.power("p1", runes.order);
    game.act("p1", {
      type: "activate",
      card: game.id("p1", hook),
      ability: 0,
      targets: [[victim]],
    });
    settle(game);
    game.act("p1", { type: "chooseCards", cards: [selected] });
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.players.p1.deck).toEqual([rest]);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    expect(game.attempt("p1", { type: "play", card: selected }).ok).toBe(false);
    game.act("p1", { type: "cancelPlay" });
    expect(game.state.cards[selected].zone).toBe("banished");
    expect(game.state.players.p1.deck).toEqual([rest]);
  });
  it("Dazzling Aurora leaves its revealed unit banished if no friendly unit can pay its additional cost", () => {
    const aurora = "ogn-160-298";
    const game = setup({ board: [{ cardId: aurora }], deck: [patron, guard] });
    const selected = game.state.players.p1.deck[0];
    game.act("p1", { type: "endTurn" });
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    expect(game.attempt("p1", { type: "play", card: selected }).ok).toBe(false);
    game.act("p1", { type: "cancelPlay" });
    expect(game.state.cards[selected].zone).toBe("banished");
    expect(game.state.players.p1.deck).not.toContain(selected);
    expect(game.state.cards[game.id("p1", aurora)].zone).toBe("board");
  });
  it("Promising Future leaves both unpayable selected cards banished without restoring the inspected decks", () => {
    const game = setup({ hand: [future], deck: [patron, guard] }, { deck: [patron, guard] });
    const first = game.state.players.p1.deck[0],
      second = game.state.players.p2.deck[0];
    fund(game, future);
    game.act("p1", { type: "play", card: game.id("p1", future) });
    settle(game);
    game.act("p1", { type: "chooseCards", cards: [first] });
    game.act("p2", { type: "chooseCards", cards: [second] });
    for (const [player, card] of [
      ["p2", second],
      ["p1", first],
    ] as const) {
      expect(game.attempt(player, { type: "play", card }).ok).toBe(false);
      game.act(player, { type: "cancelPlay" });
      expect(game.state.cards[card]).toMatchObject({ zone: "banished", controller: player });
      expect(game.state.players[player].deck).toHaveLength(1);
    }
    expect(game.state.pendingPlays).toEqual([]);
    expect(game.state.cards[game.id("p1", future)].zone).toBe("trash");
  });
  it.each([false, true])(
    "Promising Future retains the selected unit's Power cost and optional Accelerate=%s",
    (accelerate) => {
      const captain = "ogn-162-298";
      const game = setup({ hand: [future], deck: [guard] }, { deck: [captain] });
      const first = game.state.players.p1.deck[0],
        second = game.state.players.p2.deck[0];
      fund(game, future);
      game.act("p1", { type: "play", card: game.id("p1", future) });
      settle(game);
      const action = { type: "play" as const, card: second, accelerate };
      expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
      expect(game.attempt("p2", action).ok).toBe(false);
      game.power("p2", runes.body);
      if (accelerate) {
        expect(game.attempt("p2", action).ok).toBe(false);
        game.energy("p2", 1);
        expect(game.attempt("p2", action).ok).toBe(false);
        game.power("p2", runes.body);
      }
      game.act("p2", action);
      expect(game.state.cards[second]).toMatchObject({ zone: "board", ready: accelerate });
      expect(game.state.players.p2.energy).toBe(0);
      expect(game.state.players.p2.power.body).toBe(0);
      game.act("p1", { type: "play", card: first });
      expect(game.state.cards[first].zone).toBe("board");
    },
  );
  it("Promising Future lets the opponent keep floating Power and continues the other player's play", () => {
    const game = setup({ hand: [future], deck: [guard] }, { deck: ["ogn-162-298"] });
    const first = game.playerOne.state.deck[0];
    const second = game.playerTwo.state.deck[0];
    fund(game, future);
    game.playerOne.play(game.id("p1", future));
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
    game.power("p2", runes.body);
    expect(applyAction(game.state, "p2", { type: "play", card: second }).ok).toBe(true);
    game.act("p2", { type: "cancelPlay" });
    expect(game.playerTwo.state.power.body).toBe(1);
    expect(game.card(second).zone).toBe("banished");
    game.playerOne.play(first);
    expect(game.card(first).zone).toBe("board");
    expect(game.state.pendingPlays).toEqual([]);
  });
  it("Promising Future pays a mandatory sacrifice and finalizes the earlier pending card before its death trigger", () => {
    const lastBreath = "ogn-096-298";
    const game = setup(
      { hand: [future], deck: [guard] },
      { deck: [patron, guard], board: [{ cardId: lastBreath }] },
    );
    const first = game.state.players.p1.deck[0],
      second = game.state.players.p2.deck[0],
      victim = game.id("p2", lastBreath, "board");
    fund(game, future);
    game.act("p1", { type: "play", card: game.id("p1", future) });
    settle(game);
    game.act("p2", { type: "chooseCards", cards: [second] });
    expect(game.attempt("p2", { type: "play", card: second }).ok).toBe(false);
    game.act("p2", { type: "play", card: second, costs: [[victim]] });
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.cards[second].zone).toBe("board");
    expect(game.state.players.p2.hand).toHaveLength(0);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    game.act("p1", { type: "play", card: first });
    settle(game);
    expect(game.state.cards[first].zone).toBe("board");
    expect(game.state.players.p2.hand).toHaveLength(1);
  });
});

it("Retreat removes the Chosen Champion setup marker before hand entry and replay does not restore it", () => {
  const vi = "ogn-036-298",
    retreat = "ogn-104-298";
  const game = setup({ champion: vi, hand: [retreat, vi] });
  const id = game.id("p1", vi, "champion");
  expect(projectGame(game.state, "p2").players.p1.chosenChampion).toBe(id);
  fund(game, vi);
  game.act("p1", { type: "play", card: id });
  fund(game, retreat);
  game.act("p1", { type: "play", card: game.id("p1", retreat), targets: [[id]] });
  settle(game);
  expect(game.state.players.p1.hand).toContain(id);
  expect(projectGame(game.state, "p2").players.p1.hand).toBeUndefined();
  for (const viewer of ["p1", "p2", undefined] as const)
    expect(projectGame(game.state, viewer).players.p1.chosenChampion).toBeUndefined();
  fund(game, vi);
  game.act("p1", { type: "play", card: id });
  expect(game.state.cards[id].zone).toBe("board");
  expect(projectGame(game.state, "p2").players.p1.chosenChampion).toBeUndefined();
  expect(game.state.players.p1.chosenChampion).toBe(id);
});

it("Forge of the Future recycles the Chosen Champion without a distinguishable setup marker in the secret deck", () => {
  const vi = "ogn-036-298",
    kill = "ogn-229-298",
    forge = "ogn-212-298";
  const game = setup({ champion: vi, hand: [kill], board: [{ cardId: forge }] });
  const id = game.id("p1", vi, "champion");
  fund(game, vi);
  game.act("p1", { type: "play", card: id });
  fund(game, kill);
  game.act("p1", { type: "play", card: game.id("p1", kill), targets: [[id]] });
  settle(game);
  expect(projectGame(game.state, "p2").players.p1.chosenChampion).toBe(id);
  game.act("p1", {
    type: "activate",
    card: game.id("p1", forge),
    ability: 0,
    costs: [[game.id("p1", forge)]],
    targets: [[id]],
  });
  settle(game);
  expect(game.state.players.p1.deck).toContain(id);
  for (const viewer of ["p1", "p2", undefined] as const) {
    const view = projectGame(game.state, viewer);
    expect(view.players.p1.chosenChampion).toBeUndefined();
    expect(view.cards.some((c) => c.id === id)).toBe(false);
  }
});
