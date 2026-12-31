import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const beast = "sfd-132-221";
const unit = "ogn-219-298";
const rune = "ogn-166-298";

describe("Beast Below", () => {
  it("returns another friendly unit and an enemy unit when played", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [beast],
        board: [{ cardId: unit }, ...Array.from({ length: 9 }, () => ({ cardId: rune }))],
      },
      p2: { board: [{ cardId: unit }] },
    });
    const friendly = game.id("p1", unit, "board");
    const enemy = game.id("p2", unit, "board");
    game.energy("p1", 7);
    game.power("p1", rune, 2);
    game.playerOne.play(game.id("p1", beast, "hand"));
    game.resolveChain();
    const source = game.id("p1", beast, "board");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[source], [enemy]] });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[friendly], [friendly]] });
    game.playerOne.chooseTargets([[friendly], [enemy]]);
    game.resolveChain();
    expect(game.state.cards[friendly].zone).toBe("hand");
    expect(game.state.cards[enemy].zone).toBe("hand");
    expect(game.state.cards[source].zone).toBe("board");
  });
});
