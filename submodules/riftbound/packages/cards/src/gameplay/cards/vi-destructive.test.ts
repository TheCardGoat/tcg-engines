import { expectGankingMovement } from "../testing/ganking.ts";
import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields } from "../testing/costs.ts";

describe("Vi", () => {
  it("moves between battlefields with Ganking", () => expectGankingMovement("ogn-036-298"));
  it("Vi's recycle payment is required for every activation", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: "ogn-036-298" }],
          trash: ["ogn-219-298"],
        },
      },
      fields,
    );
    const card = game.id("p1", "ogn-036-298"),
      trash = game.id("p1", "ogn-219-298", "trash");
    const initial = might(game.state, game.state.cards[card]);
    game.playerOne.expectFailure({ type: "activate", card, ability: 0 });
    game.playerOne.activate(card, 0, { costs: [[trash]] });
    game.resolveChain();
    expect(might(game.state, game.state.cards[card])).toBe(initial + 1);
    game.playerOne.expectFailure({ type: "activate", card, ability: 0, costs: [[trash]] });
  });
});
