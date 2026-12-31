import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Ravenbloom Student", () => {
  it("gains Might after its controller plays a spell, until turn end", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298"],
          board: [...resources(), { cardId: "ogn-103-298" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const student = game.id("p1", "ogn-103-298");
    play(game, "ogn-095-298", [[game.id("p1", "ogn-219-298")]]);
    settle(game);
    expect(might(game.state, game.state.cards[student])).toBe(3);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[student])).toBe(2);
  });
});
