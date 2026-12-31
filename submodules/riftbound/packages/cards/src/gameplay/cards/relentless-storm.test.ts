import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, play, settle } from "../testing/triggers.ts";

describe("Relentless Storm", () => {
  it("Relentless Storm checks Might at the play event and consumes its exhaust cost before channeling", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-219-298", "ogn-088-298"],
          board: resources(),
          legend: "ogn-249-298",
          runeDeck: [runeIds.fury],
        },
      },
      fields,
    );
    play(game, "ogn-219-298");
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    play(game, "ogn-088-298");
    expect(game.state.prompt).toMatchObject({ type: "targets" });
    game.playerOne.chooseTargets([]);
    expect(game.state.cards[game.id("p1", "ogn-249-298")].ready).toBe(false);
    expect(game.state.players.p1.runeDeck).toHaveLength(1);
    settle(game);
    expect(game.state.players.p1.runeDeck).toHaveLength(0);
  });
});
