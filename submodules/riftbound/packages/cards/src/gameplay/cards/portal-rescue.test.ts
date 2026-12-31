import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/limited-play.ts";

describe("Portal Rescue", () => {
  it("Portal Rescue finishes before the banished unit finalizes, then plays a fresh exhausted unit to base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-102-298"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298", location: "battlefield:0", buff: 1, damage: 1 },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      rescue = game.id("p1", "ogn-102-298");
    const oldVersion = game.state.cards[unit].version;
    play(game, "ogn-102-298", [[unit]]);
    settle(game);
    expect(game.state.cards[rescue].zone).toBe("trash");
    expect(game.state.cards[unit].zone).toBe("chain");
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.state.players.p1.finalized).toBe(1);
    expect(game.state.players.p1.played).toBe(1);
    game.playerOne.expectFailure({ type: "play", card: unit, location: "battlefield:0" });
    game.playerOne.expectFailure({ type: "cancelPlay" });
    game.playerTwo.expectFailure({ type: "pass" });
    game.playerOne.play(unit);
    expect(game.state.cards[unit]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
      buff: 0,
      damage: 0,
    });
    expect(game.state.cards[unit].version).toBeGreaterThan(oldVersion);
    expect(game.state.players.p1.finalized).toBe(2);
    expect(game.state.players.p1.played).toBe(2);
    expect(game.state.pendingPlays).toEqual([]);
  });
  it("Portal Rescue lets a borrowed unit's owner replay it to their base", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-102-298"],
          board: [...resources(), { cardId: "ogn-219-298", owner: "p2" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-102-298", [[unit]]);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
    game.playerOne.expectFailure({ type: "play", card: unit });
    game.playerTwo.play(unit);
    expect(game.state.cards[unit]).toMatchObject({
      zone: "board",
      controller: "p2",
      owner: "p2",
      location: "p2:base",
    });
    expect(game.state.players.p2.finalized).toBe(1);
  });
  it("Portal Rescue cannot bring a token back from banishment", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-102-298"], board: [...resources(), { cardId: "ogn-271-298" }] } },
      fields,
    );
    const token = game.id("p1", "ogn-271-298");
    play(game, "ogn-102-298", [[token]]);
    settle(game);
    expect(game.state.cards[token].zone).toBe("removed");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
});
