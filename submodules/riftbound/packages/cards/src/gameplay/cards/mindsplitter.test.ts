import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/resolution-selection.ts";

describe("Mindsplitter", () => {
  it("Mindsplitter reveals and discards on its play trigger and attributes the discard to its owner", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-192-298"], board: resources() },
        p2: {
          hand: ["ogn-219-298", "ogn-095-298"],
          board: [{ cardId: "ogn-202-298", ready: false }],
        },
      },
      fields,
    );
    const hand = game.state.players.p2.hand,
      jinx = game.id("p2", "ogn-202-298");
    play(game, "ogn-192-298");
    expect(game.state.events.some((e) => e.type === "revealed")).toBe(false);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p1", options: hand });
    game.playerOne.chooseCards([hand[0]]);
    expect(game.state.cards[hand[0]].zone).toBe("trash");
    expect(game.state.players.p2.discardedThisTurn).toBe(1);
    expect(game.state.players.p1.discardedThisTurn ?? 0).toBe(0);
    settle(game);
    expect(game.state.cards[jinx].ready).toBe(true);
  });
});
