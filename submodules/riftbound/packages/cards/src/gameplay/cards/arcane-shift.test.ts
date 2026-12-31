import { describe, expect, it } from "vitest";

import {
  shift,
  unit,
  small,
  big,
  runes,
  setup,
  settle,
  start,
  cast,
} from "../testing/spell-unit-plays.ts";

describe("Arcane Shift", () => {
  function basic(extra: string[] = []) {
    return setup(
      {
        hand: [shift, ...extra],
        board: [{ cardId: unit, location: "battlefield:0", buff: 1, damage: 1 }],
      },
      { hand: ["ogn-104-298"], board: [{ cardId: big, location: "battlefield:1" }] },
    );
  }
  it("banishes and queues the friendly unit, deals damage, and banishes itself before the new unit finalizes", () => {
    const game = basic(),
      a = game.id("p1", unit),
      b = game.id("p2", big),
      spell = game.id("p1", shift),
      version = game.state.cards[a].version;
    cast(game, shift, [[a], [b]]);
    expect(game.state.cards[spell].zone).toBe("banished");
    expect(game.state.cards[b].damage).toBe(3);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p1" });
    expect(game.state.cards[a]).toMatchObject({ zone: "chain", buff: 0, damage: 0 });
    expect(game.state.cards[a].version).toBeGreaterThan(version);
    expect(game.state.battlefields[0].controller).toBe("p1");
    game.playerOne.play(a, { location: "battlefield:0" });
    settle(game);
    expect(game.state.cards[a]).toMatchObject({
      zone: "board",
      ready: false,
      location: "battlefield:0",
    });
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("returns a stolen unit to its owner for the free play", () => {
    const game = setup(
      { hand: [shift], board: [{ cardId: unit, owner: "p2", location: "battlefield:0" }] },
      { board: [{ cardId: big, location: "battlefield:1" }] },
    );
    const a = game.id("p1", unit),
      b = game.id("p2", big);
    cast(game, shift, [[a], [b]]);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
    game.playerOne.expectFailure({ type: "play", card: a });
    game.playerTwo.play(a);
    expect(game.state.cards[a]).toMatchObject({
      controller: "p2",
      owner: "p2",
      location: "p2:base",
    });
  });
  it("still damages and banishes itself if its friendly target leaves in response", () => {
    const game = basic(["ogn-104-298"]),
      a = game.id("p1", unit),
      b = game.id("p2", big);
    start(game, shift, [[a], [b]]);
    cast(game, "ogn-104-298", [[a]]);
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.cards[b].damage).toBe(3);
    expect(game.state.cards[game.id("p1", shift)].zone).toBe("banished");
  });
  it("still queues its friendly unit when the enemy target leaves in response", () => {
    const game = basic(),
      a = game.id("p1", unit),
      b = game.id("p2", big);
    start(game, shift, [[a], [b]]);
    cast(game, "ogn-104-298", [[b]], "p2");
    expect(game.state.cards[b].zone).toBe("hand");
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.play(a);
    expect(game.state.cards[a].zone).toBe("board");
  });
  it("does not replay a banished token", () => {
    const game = setup(
      { hand: [shift], board: [{ cardId: "token:sand-soldier" }] },
      { board: [{ cardId: big, location: "battlefield:1" }] },
    );
    const a = game.id("p1", "token:sand-soldier"),
      b = game.id("p2", big);
    cast(game, shift, [[a], [b]]);
    expect(game.state.cards[a].zone).toBe("removed");
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.cards[b].damage).toBe(3);
  });
  it("self-banish stops subsequent Repeat executions", () => {
    const game = setup(
      { hand: [shift], board: [{ cardId: unit }, { cardId: small }, { cardId: "sfd-078-221" }] },
      { board: [{ cardId: big, location: "battlefield:1" }] },
    );
    const a = game.id("p1", unit),
      c = game.id("p1", small),
      b = game.id("p2", big);
    game.power("p1", runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    settle(game);
    game.energy("p1", 6);
    game.power("p1", runes.mind, 2);
    game.playerOne.play(game.id("p1", shift), { repeat: [0], targets: [[a], [b], [c], [b]] });
    settle(game);
    expect(game.state.pendingPlays?.map((play) => play.card)).toEqual([a]);
    expect(game.state.cards[c].zone).toBe("board");
    expect(game.state.cards[b].damage).toBe(3);
    game.playerOne.play(a);
  });
});
