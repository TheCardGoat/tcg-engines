import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund } from "../testing/repeat.ts";

describe("Marching Orders", () => {
  it("Marching Orders rebinds both sides of the second duel", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-114-221"],
          board: [...resources(), { cardId: "ogn-088-298" }, { cardId: "ogn-088-298" }],
        },
        p2: {
          board: [
            { cardId: "ogn-219-298", location: "battlefield:0" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const [a, b] = game.ids("p1", "ogn-088-298"),
      [x, y] = game.ids("p2", "ogn-219-298", "board");
    fund(game, "sfd-114-221", true);
    game.playerOne.play(game.id("p1", "sfd-114-221"), {
      repeat: [0],
      targets: [[a], [x], [b], [y]],
    });
    settle(game);
    expect([a, b].map((id) => game.state.cards[id].damage)).toEqual([4, 4]);
    expect([x, y].map((id) => game.state.cards[id].zone)).toEqual(["trash", "trash"]);
  });
});
