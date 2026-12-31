import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/linked-effects.ts";

describe("Convergent Mutation", () => {
  it("Convergent Mutation requires a different friendly unit and reads its current Might", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-108-298", "ogn-095-298"],
          board: [...resources(), { cardId: "ogn-052-298" }, { cardId: "ogn-088-298" }],
        },
      },
      fields,
    );
    const first = game.id("p1", "ogn-052-298"),
      second = game.id("p1", "ogn-088-298");
    fund(game, "ogn-108-298");
    const card = game.id("p1", "ogn-108-298");
    game.playerOne.expectFailure({ type: "play", card, targets: [[first], [first]] });
    game.playerOne.play(card, { targets: [[first], [second]] });
    fund(game, "ogn-095-298");
    game.playerOne.play(game.id("p1", "ogn-095-298"), { targets: [[second]] });
    game.resolveChain();
    expect(might(game.state, game.state.cards[first])).toBe(7);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[first])).toBe(2);
  });
  it("Convergent Mutation ignores its linked increase when the comparison unit leaves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-108-298", "ogn-104-298"],
          board: [...resources(), { cardId: "ogn-052-298" }, { cardId: "ogn-088-298" }],
        },
      },
      fields,
    );
    const first = game.id("p1", "ogn-052-298"),
      second = game.id("p1", "ogn-088-298");
    fund(game, "ogn-108-298");
    game.playerOne.play(game.id("p1", "ogn-108-298"), { targets: [[first], [second]] });
    fund(game, "ogn-104-298");
    game.playerOne.play(game.id("p1", "ogn-104-298"), { targets: [[second]] });
    game.resolveChain();
    expect(might(game.state, game.state.cards[first])).toBe(2);
  });
});
