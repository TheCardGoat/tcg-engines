import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const firstMate = "ogn-132-298";
const unit = "ogn-219-298";
const rune = "ogn-126-298";

describe("First Mate", () => {
  it("readies another exhausted unit when played", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [firstMate],
        board: [
          { cardId: unit, ready: false },
          ...Array.from({ length: 3 }, () => ({ cardId: rune })),
        ],
      },
    });
    const other = game.id("p1", unit, "board");
    game.energy("p1", 3);
    game.playerOne.play(game.id("p1", firstMate, "hand"));
    game.resolveChain();
    expect(game.state.prompt?.type).toBe("targets");
    const source = game.id("p1", firstMate, "board");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[source]] });
    expect(game.state.cards[other].ready).toBe(false);
    game.playerOne.chooseTargets([[other]]);
    game.resolveChain();
    expect(game.state.cards[other].ready).toBe(true);
  });
});
