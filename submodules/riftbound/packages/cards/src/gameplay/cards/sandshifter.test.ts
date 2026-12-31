import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const sandshifter = "sfd-158-221";
const small = "ogn-044-298";
const big = "ogn-219-298";
const rune = "ogn-214-298";

describe("Sandshifter", () => {
  it("kills an enemy with at most 3 Might when played", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [sandshifter],
        board: [{ cardId: small }, ...Array.from({ length: 7 }, () => ({ cardId: rune }))],
      },
      p2: { board: [{ cardId: small }, { cardId: big }] },
    });
    const friendly = game.id("p1", small, "board");
    const victim = game.id("p2", small, "board");
    const larger = game.id("p2", big, "board");
    game.energy("p1", 5);
    game.power("p1", rune, 2);
    game.playerOne.play(game.id("p1", sandshifter, "hand"));
    game.resolveChain();
    expect(game.state.prompt?.type).toBe("targets");
    for (const invalid of [friendly, larger]) {
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[invalid]] });
    }
    game.playerOne.chooseTargets([[victim]]);
    game.resolveChain();
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.cards[larger].zone).toBe("board");
  });
});
