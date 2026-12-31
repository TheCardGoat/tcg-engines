import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/kill-attribution.ts";

describe("Solari Shrine", () => {
  it("Solari Shrine exhausts for a stunned enemy killed by its controller", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-050-298", "ogn-229-298"],
          board: [...resources(), { cardId: "ogn-072-298" }],
        },
        p2: { board: [{ cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298");
    const shrine = game.id("p1", "ogn-072-298", "board");
    play(game, "ogn-050-298", [[victim]]);
    settle(game);
    play(game, "ogn-229-298", [[victim]]);
    settle(game);
    expect(game.state.prompt?.type).toBe("targets");
    expect(game.state.cards[shrine].ready).toBe(true);
    game.playerOne.chooseTargets([]);
    expect(game.state.cards[shrine].ready).toBe(false);
    expect(game.state.players.p1.hand).toHaveLength(0);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
});
