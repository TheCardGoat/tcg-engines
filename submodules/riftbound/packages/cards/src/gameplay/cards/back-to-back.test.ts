import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

const back = "ogn-206-298";
const unit = "ogn-219-298";
const rune = "ogn-214-298";

describe("Back to Back", () => {
  it("gives exactly two friendly units +2 Might for the turn", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [back],
        board: [
          { cardId: unit },
          { cardId: unit },
          ...Array.from({ length: 3 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit }] },
    });
    const friends = game.ids("p1", unit, "board");
    const enemy = game.id("p2", unit, "board");
    const before = friends.map((id) => might(game.state, game.state.cards[id]));
    game.energy("p1", 3);
    const card = game.id("p1", back, "hand");
    for (const targets of [[friends[0]], [friends[0], enemy]]) {
      game.playerOne.expectFailure({ type: "play", card, targets: [targets] });
    }
    game.playerOne.play(card, { targets: [friends] });
    game.resolveChain();
    friends.forEach((id, i) => expect(might(game.state, game.state.cards[id])).toBe(before[i] + 2));
    game.playerOne.endTurn();
    game.resolveChain();
    friends.forEach((id, i) => expect(might(game.state, game.state.cards[id])).toBe(before[i]));
  });
});
