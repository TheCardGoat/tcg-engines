import { describe, expect, it } from "vitest";
import {
  applyAction,
  createTestGame,
  RiftboundTestEngine,
  projectGame,
  victoryScore,
} from "./index.ts";
import type { Action, DeckList, GameState, PlayerId } from "./index.ts";
const rune = "ogn-126-298";
const runes = (n: number) => Array.from({ length: n }, () => ({ cardId: rune }));
const fields = ["ogn-280-298", "ogn-297-298"];
function act(state: GameState, player: PlayerId, action: Action): GameState {
  const result = applyAction(state, player, action);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}
function settle(state: GameState): GameState {
  for (let i = 0; i < 100; i++) {
    if (state.prompt?.type === "orderTriggers")
      state = act(state, state.prompt.player, { type: "orderTriggers", ids: state.prompt.ids });
    else if (state.prompt || !state.chain.length) return state;
    else state = act(state, state.priority, { type: "pass" });
  }
  throw new Error("Chain did not settle");
}

describe("battlefield scoring and Beginning effects", () => {
  it.each([7, 8])(
    "Aspirant's Climb changes both victory and the final-conquer threshold (start=%s)",
    (points) => {
      const game = new RiftboundTestEngine(
        { p1: { points, board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-219-298" }] } },
        ["ogn-276-298", "ogn-297-298"],
      );
      const [first, second] = game.ids("p1", "ogn-219-298", "board");
      expect(victoryScore(game.state)).toBe(9);
      expect(projectGame(game.state).victoryScore).toBe(9);
      game.playerOne.move([first], "battlefield:0");
      game.pass();
      game.pass();
      expect(game.playerOne.state.points).toBe(8);
      expect(game.playerOne.state.hand).toHaveLength(points === 8 ? 1 : 0);
      expect(game.state.winner).toBeUndefined();
      game.playerOne.move([second], "battlefield:1");
      game.pass();
      game.pass();
      expect(game.state.winner).toBe("p1");
      expect(game.playerOne.state.points).toBe(9);
    },
  );

  it("two instances of Aspirant's Climb stack", () => {
    const game = new RiftboundTestEngine(
      { p1: { points: 8, board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-219-298" }] } },
      ["ogn-276-298", "ogn-276-298"],
    );
    const [first, second] = game.ids("p1", "ogn-219-298", "board");
    expect(victoryScore(game.state)).toBe(10);
    game.playerOne.move([first], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.state.winner).toBeUndefined();
    game.playerOne.move([second], "battlefield:1");
    game.pass();
    game.pass();
    expect(game.playerOne.state.points).toBe(10);
    expect(game.state.winner).toBe("p1");
  });

  it("repeated burnout uses the modified victory threshold", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-095-298"], deck: [], board: [...runes(1), { cardId: "ogn-219-298" }] } },
      ["ogn-276-298", "ogn-297-298"],
    );
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", "ogn-095-298"), {
      targets: [[game.id("p1", "ogn-219-298", "board")]],
    });
    game.resolveChain();
    expect(game.state.winner).toBe("p2");
    expect(game.playerTwo.state.points).toBe(9);
  });

  it("each player's first Beginning triggers Obelisk and Arena even on an opponent-owned battlefield", () => {
    const deck: DeckList = {
      legend: "ogs-023-024",
      champion: "ogs-007-024",
      main: Array<string>(12).fill("ogn-219-298"),
      runes: Array<string>(12).fill(rune),
      battlefields: ["ogn-284-298"],
    };
    let state = createTestGame({
      players: [deck, { ...deck, battlefields: ["ogn-290-298"] }],
      seed: 9,
      firstPlayer: "p1",
    });
    state = act(state, "p1", { type: "mulligan", cards: [] });
    state = act(state, "p2", { type: "mulligan", cards: [] });
    expect(state.prompt).toMatchObject({ type: "orderTriggers", player: "p1" });
    expect(state.players.p1.points).toBe(0);
    state = settle(state);
    expect(state.players.p1).toMatchObject({ points: 1, turns: 1 });
    expect(state.players.p1.runeDeck).toHaveLength(9);
    state = settle(act(state, "p1", { type: "endTurn" }));
    expect(state.players.p2).toMatchObject({ points: 1, turns: 1 });
    expect(state.players.p2.runeDeck).toHaveLength(8);
    state = settle(act(state, "p2", { type: "endTurn" }));
    expect(state.players.p1.points).toBe(1);
    expect(state.players.p1.runeDeck).toHaveLength(7);
  });

  it.each(["battlefield:0", "battlefield:1"] as const)(
    "a controlled first-Beginning battlefield benefits the active player (%s)",
    (location) => {
      const deck: DeckList = {
        legend: "ogn-251-298",
        champion: "ogn-030-298",
        main: Array<string>(12).fill("ogn-010-298"),
        runes: Array<string>(12).fill("ogn-007-298"),
        battlefields: ["ogn-284-298"],
      };
      let state = createTestGame({
        players: [deck, { ...deck, battlefields: ["ogn-290-298"] }],
        seed: 9,
        firstPlayer: "p1",
      });
      state = act(state, "p1", { type: "mulligan", cards: [] });
      state = settle(act(state, "p2", { type: "mulligan", cards: [] }));
      const runes = Object.values(state.cards).filter(
        (card) =>
          card.controller === "p1" && card.zone === "board" && card.cardId === "ogn-007-298",
      );
      for (const card of runes)
        state = act(state, "p1", { type: "rune", card: card.id, mode: "energy" });
      state = act(state, "p1", { type: "rune", card: runes[0].id, mode: "power" });
      const unit = state.players.p1.hand[0];
      state = act(state, "p1", { type: "play", card: unit, accelerate: true });
      state = act(state, "p1", { type: "move", cards: [unit], destination: location });
      state = act(state, state.priority, { type: "pass" });
      state = act(state, state.priority, { type: "pass" });
      const points = state.players.p1.points;
      state = act(state, "p1", { type: "endTurn" });
      while (state.prompt?.type === "orderTriggers")
        state = act(state, state.prompt.player, { type: "orderTriggers", ids: state.prompt.ids });
      expect(state.chain.find((item) => item.source.id === location)?.controller).toBe("p1");
      state = settle(state);
      expect(state.players.p2).toMatchObject({ points: 1, turns: 1 });
      expect(state.players.p2.runeDeck).toHaveLength(8);
      expect(state.players.p1.points).toBe(points);
    },
  );

  it.each([6, 7])(
    "Grand Plaza checks its seven-unit condition at the hold event (%s units)",
    (count) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-104-298"],
            board: [
              ...runes(1),
              ...Array.from({ length: count }, () => ({
                cardId: "ogn-219-298",
                location: "battlefield:0" as const,
              })),
            ],
          },
        },
        ["ogn-293-298", "ogn-297-298"],
      );
      game.playerOne.endTurn();
      game.playerTwo.endTurn();
      if (count === 7) {
        expect(game.state.chain).toHaveLength(1);
        game.playerOne.energy(1);
        game.playerOne.play(game.id("p1", "ogn-104-298"), {
          targets: [[game.id("p1", "ogn-219-298", "board")]],
        });
        game.resolveChain();
        expect(game.state.winner).toBe("p1");
        expect(game.playerOne.state.points).toBe(1);
      } else expect(game.state.winner).toBeUndefined();
    },
  );

  it.each([5, 6])(
    "Find Your Center compares the opponent's score with Aspirant's increased victory score (%s)",
    (points) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["ogn-047-298"], board: runes(3), runeDeck: [rune] }, p2: { points } },
        ["ogn-276-298", "ogn-297-298"],
      );
      game.playerOne.energy(1);
      const action = { type: "play" as const, card: game.id("p1", "ogn-047-298") };
      expect(game.attempt("p1", action).ok).toBe(points === 6);
      if (points === 5) game.playerOne.energy(2);
      game.act("p1", action);
      game.resolveChain();
      expect(game.playerOne.state.hand).toHaveLength(1);
      expect(game.playerOne.state.runeDeck).toHaveLength(0);
    },
  );
});

describe("champion identity and recycling", () => {
  it("Hallowed Tomb lets its controller choose either copy of the chosen champion", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          champion: "ogn-078-298",
          trash: ["ogn-078-298"],
          hand: ["ogn-229-298"],
          board: [
            ...runes(16),
            ...Array.from({ length: 3 }, () => ({ cardId: "ogn-042-298" })),
            ...Array.from({ length: 3 }, () => ({ cardId: "ogn-214-298" })),
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      ["ogn-281-298", "ogn-297-298"],
    );
    const chosen = game.playerOne.state.chosenChampion!,
      other = game.id("p1", "ogn-078-298", "trash");
    game.playerOne.energy(5);
    game.playerOne.power("ogn-042-298");
    game.playerOne.play(chosen);
    game.playerOne.energy(4);
    game.playerOne.power("ogn-214-298", 2);
    game.playerOne.play(game.id("p1", "ogn-229-298"), { targets: [[chosen]] });
    game.resolveChain();
    expect(game.card(chosen).zone).toBe("trash");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    game.act("p1", { type: "chooseTargets", targets: [[other]] });
    game.resolveChain();
    expect(game.state.cards[chosen].zone).toBe("trash");
    expect(game.state.cards[other].zone).toBe("champion");
    expect(game.state.players.p1.chosenChampion).toBe(chosen);
  });

  it("Sigil of the Storm recycles a rune without granting power or triggering Karma", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...runes(2), { cardId: "ogn-235-298" }, { cardId: "ogn-219-298" }] } },
      ["ogn-287-298", "ogn-297-298"],
    );
    const card = game.id("p1", rune, "board");
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.pass();
    game.pass();
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ reason: "recycle", min: 1, max: 1 });
    game.playerOne.chooseCards([card]);
    expect(game.card(card).zone).toBe("runeDeck");
    expect(game.playerOne.state.power).toEqual({});
    expect(game.state.chain).toEqual([]);
  });

  it("Mundo recycles three cards as one event for Karma and immediately loses that Might", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          trash: ["ogn-219-298", "ogn-049-298", "ogn-052-298", "ogn-088-298"],
          board: [{ cardId: "ogn-109-298" }, { cardId: "ogn-235-298" }],
        },
      },
      fields,
    );
    const mundo = game.id("p1", "ogn-109-298");
    expect(game.might(mundo)).toBe(10);
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    const selected = game.playerOne.state.trash.slice(0, 3);
    expect(game.state.prompt).toMatchObject({ reason: "recycle", min: 3, max: 3 });
    game.playerOne.expectFailure({ type: "chooseCards", cards: selected.slice(0, 2) });
    game.playerOne.chooseCards(selected);
    expect(game.might(mundo)).toBe(7);
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    expect(game.state.triggers).toHaveLength(1);
    game.playerOne.chooseTargets([[mundo]]);
    game.resolveChain();
    expect(game.card(mundo).buff).toBe(1);
    expect(game.might(mundo)).toBe(8);
    expect(game.playerOne.state.deck.slice(-3).sort()).toEqual([...selected].sort());
  });

  it("Mundo recycles as many as possible when fewer than three cards remain", () => {
    const game = new RiftboundTestEngine(
      { p1: { trash: ["ogn-219-298"], board: [{ cardId: "ogn-109-298" }] } },
      fields,
    );
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ min: 1, max: 1 });
    game.playerOne.chooseCards(game.playerOne.state.trash);
    expect(game.playerOne.state.trash).toEqual([]);
  });

  it("Karma observes cost recycling once, but does not observe rune resource actions", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          trash: ["ogn-219-298", "ogn-049-298", "ogn-052-298"],
          board: [...runes(2), { cardId: "ogn-099-298" }, { cardId: "ogn-235-298" }],
        },
      },
      fields,
    );
    game.playerOne.energy(1);
    game.playerOne.rune(game.id("p1", rune, "board"), "power");
    expect(game.state.prompt).toBeUndefined();
    game.playerOne.activate(game.id("p1", "ogn-099-298"), 0, {
      costs: [game.playerOne.state.trash],
    });
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    expect(game.state.triggers).toHaveLength(1);
    game.playerOne.chooseTargets([[game.id("p1", "ogn-235-298")]]);
    game.resolveChain();
    expect(game.playerOne.state.hand).toHaveLength(1);
  });

  it("Karma observes her own Vision recycling without exposing the private top-card identity", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-235-298"], board: [...runes(6), { cardId: "ogn-214-298" }] } },
      fields,
    );
    game.playerOne.energy(6);
    game.playerOne.power("ogn-214-298");
    const karma = game.id("p1", "ogn-235-298");
    game.playerOne.play(karma);
    game.resolveChain();
    const top = game.playerOne.state.deck[0];
    const kept = act(game.state, "p1", { type: "chooseCards", cards: [] });
    expect(kept.players.p1.deck).toEqual(game.playerOne.state.deck);
    expect(kept.prompt).toBeUndefined();
    expect(kept.chain).toHaveLength(0);
    expect(kept.cards[karma].buff).toBe(0);
    expect(JSON.stringify(projectGame(kept, "p2"))).not.toContain(`"${top}"`);
    game.playerOne.chooseCards([top]);
    game.playerOne.chooseTargets([[karma]]);
    expect(JSON.stringify(projectGame(game.state, "p2"))).not.toContain(`"${top}"`);
    game.resolveChain();
    expect(game.card(karma).buff).toBe(1);
    expect(game.playerOne.state.deck.at(-1)).toBe(top);
  });

  it("burnout recycles the trash as a single Karma event", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-048-298"],
          deck: [],
          trash: ["ogn-219-298", "ogn-049-298"],
          board: [...runes(2), { cardId: "ogn-235-298" }],
        },
      },
      fields,
    );
    game.playerOne.energy(2);
    game.playerOne.play(game.id("p1", "ogn-048-298"));
    game.resolveChain();
    expect(game.playerTwo.state.points).toBe(1);
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    expect(game.state.triggers).toHaveLength(1);
    game.playerOne.chooseTargets([[game.id("p1", "ogn-235-298")]]);
    game.resolveChain();
    expect(game.playerOne.state.hand).toHaveLength(1);
  });
});
