import { describe, expect, it } from "vitest";

import { applyAction, projectGame, suggestedActions } from "../../../../engine/src/index.ts";

import {
  reksai,
  unit,
  gear,
  big,
  setup,
  fund,
  cast,
  choose,
  events,
  move,
  accept,
  attack,
} from "../testing/spiritforged-inspection.ts";

describe("Rek'Sai, Swarm Queen", () => {
  it("may decline the attack trigger before revealing anything", () => {
    const game = attack([unit, gear]);
    const original = game.state.players.p1.deck;
    accept(game, false);
    expect(game.state.players.p1.deck).toEqual(original);
    expect(events(game, "revealed")).toEqual([]);
  });
  it("reveals publicly, recycles the unchosen card, and charges full costs before playing", () => {
    const game = attack([big, gear, unit]);
    const [chosen, recycled, next] = game.state.players.p1.deck;
    accept(game);
    expect(
      projectGame(game.state, "p2")
        .events.filter((e) => e.type === "revealed")
        .map((e) => e.card),
    ).toEqual([chosen, recycled]);
    choose(game, [chosen]);
    expect(game.state.pendingPlays?.[0].original.zone).toBe("banished");
    expect(game.state.players.p1.deck).toEqual([next, recycled]);
    expect(game.state.players.p1.hand).toEqual([]);
    game.playerOne.expectFailure({ type: "play", card: chosen, location: "battlefield:0" });
    fund(game, big);
    const actions = [...suggestedActions(game.state, "p1")];
    for (const location of ["p1:base", "battlefield:0"] as const) {
      expect(game.attempt("p1", { type: "play", card: chosen, location }).ok).toBe(true);
      expect(actions).toContainEqual(
        expect.objectContaining({ type: "play", card: chosen, location }),
      );
    }
    game.playerOne.expectFailure({ type: "play", card: chosen, location: "battlefield:1" });
    game.playerOne.play(chosen, { location: "battlefield:0" });
    expect(game.state.cards[chosen]).toMatchObject({
      zone: "board",
      ready: false,
      location: "battlefield:0",
    });
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("can choose the normal base location instead of the attacked battlefield", () => {
    const game = attack([unit]);
    const chosen = game.state.players.p1.deck[0];
    accept(game);
    choose(game, [chosen]);
    fund(game, unit);
    game.playerOne.play(chosen);
    expect(game.state.cards[chosen].location).toBe("p1:base");
  });
  it("can decline the revealed cards and recycle both", () => {
    const game = attack([unit, gear, big]);
    const original = game.state.players.p1.deck;
    accept(game);
    choose(game, []);
    expect(game.state.players.p1.deck[0]).toBe(original[2]);
    expect(new Set(game.state.players.p1.deck.slice(1))).toEqual(new Set(original.slice(0, 2)));
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(events(game, "draw")).toEqual([]);
  });
  it("leaves a chosen unplayable card banished", () => {
    const game = attack([big]);
    const chosen = game.state.players.p1.deck[0];
    accept(game);
    choose(game, [chosen]);
    game.playerOne.cancelPlay();
    expect(game.state.cards[chosen].zone).toBe("banished");
    expect(events(game, "burnout")).toEqual([]);
  });
  it("plays gear only at base despite the optional unit location", () => {
    const game = attack([gear]);
    const chosen = game.state.players.p1.deck[0];
    accept(game);
    choose(game, [chosen]);
    fund(game, gear);
    game.playerOne.expectFailure({ type: "play", card: chosen, location: "battlefield:0" });
    game.playerOne.play(chosen);
    expect(game.state.cards[chosen].location).toBe("p1:base");
  });
  it("still permits a normal play when Rek'Sai leaves before the attack trigger resolves", () => {
    const game = attack([unit], {
      hand: ["ogn-104-298"],
      deck: [unit],
      board: [{ cardId: reksai }],
    });
    const chosen = game.state.players.p1.deck[0],
      source = game.id("p1", reksai, "board");
    game.playerOne.chooseTargets([], { payCost: true });
    cast(game, "ogn-104-298", [[source]]);
    expect(game.state.cards[source].zone).toBe("hand");
    choose(game, [chosen]);
    fund(game, unit);
    game.playerOne.expectFailure({ type: "play", card: chosen, location: "battlefield:0" });
    game.playerOne.play(chosen);
    expect(game.state.cards[chosen].location).toBe("p1:base");
  });
  it("preserves optional placement and exact results through a saved pending play", () => {
    const game = attack([unit]);
    const chosen = game.state.players.p1.deck[0];
    accept(game);
    choose(game, [chosen]);
    fund(game, unit);
    const action = { type: "play" as const, card: chosen, location: "battlefield:0" as const };
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
  it("Warden blocks the optional battlefield while permitting base", () => {
    const game = setup(
      { deck: [unit], board: [{ cardId: reksai }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: "ogn-070-298", location: "battlefield:1" },
        ],
      },
    );
    const chosen = game.state.players.p1.deck[0];
    move(game, game.id("p1", reksai));
    accept(game);
    choose(game, [chosen]);
    fund(game, unit);
    game.playerOne.expectFailure({ type: "play", card: chosen, location: "battlefield:0" });
    game.playerOne.play(chosen);
    expect(game.state.cards[chosen].location).toBe("p1:base");
  });
});
