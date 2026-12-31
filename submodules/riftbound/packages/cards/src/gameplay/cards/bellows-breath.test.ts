import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund } from "../testing/repeat.ts";

describe("Bellows Breath", () => {
  it("Bellows Breath's same-location restriction is independent for each execution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-080-221"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const [a, b] = game.ids("p1", "ogn-219-298", "board");
    fund(game, "sfd-080-221", true);
    const action = {
      type: "play" as const,
      card: game.id("p1", "sfd-080-221"),
      repeat: [0],
      targets: [[a], [b]],
    };
    game.playerOne.expectFailure({ ...action, targets: [[a, b], []] });
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[a].damage).toBe(1);
    expect(game.state.cards[b].damage).toBe(1);
  });
});
