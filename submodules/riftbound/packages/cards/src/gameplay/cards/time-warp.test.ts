import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, projectGame } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle, finishTurn } from "../testing/additional-turns.ts";

describe("Time Warp", () => {
  it("Time Warp inserts a turn only on resolution and remains banished after execution", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-122-298"], board: resources() } },
      fields,
    );
    const warp = game.id("p1", "ogn-122-298", "hand");
    play(game, "ogn-122-298");
    expect(game.state.additionalTurns ?? []).toEqual([]);
    expect(game.state.cards[warp].zone).toBe("chain");
    settle(game);
    expect(game.state.additionalTurns).toEqual(["p1"]);
    expect(game.state.cards[warp].zone).toBe("banished");
    expect(game.state.players.p1.trash).not.toContain(warp);
    expect(game.state.players.p1.played).toBe(1);
    expect(projectGame(game.state, "p2").additionalTurns).toEqual(["p1"]);
    finishTurn(game);
    expect(game.state.turnPlayer).toBe("p1");
    expect(game.state.resumeTurn).toBe("p2");
    expect(game.state.turn).toBe(2);
    finishTurn(game);
    expect(game.state.turnPlayer).toBe("p2");
    expect(game.state.resumeTurn).toBeUndefined();
    finishTurn(game);
    expect(game.state.turnPlayer).toBe("p1");
  });
});
