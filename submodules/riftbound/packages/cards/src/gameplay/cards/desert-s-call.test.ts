import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund } from "../testing/repeat.ts";

describe("Desert's Call", () => {
  it("Desert's Call permits a separate token location on each execution without another play", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-031-221"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    fund(game, "sfd-031-221", true);
    game.playerOne.play(game.id("p1", "sfd-031-221"), { repeat: [0] });
    settle(game);
    expect(game.state.prompt?.type).toBe("token");
    game.playerOne.chooseLocation("p1:base");
    expect(game.state.prompt?.type).toBe("token");
    game.playerOne.chooseLocation("battlefield:0");
    settle(game);
    const ids = game.ids("p1", "token:sand-soldier", "board");
    expect(ids.map((id) => game.state.cards[id].location)).toEqual(["p1:base", "battlefield:0"]);
    expect(game.state.players.p1.finalized).toBe(1);
  });
});
