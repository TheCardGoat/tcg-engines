import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const evangel = "ogn-239-298";
const recruit = "ogn-271-298";
const vengeance = "ogn-229-298";
const rune = "ogn-214-298";

describe("Machine Evangel", () => {
  it("plays three Recruit tokens into its controller's base when it dies", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [vengeance],
        board: [{ cardId: evangel }, ...Array.from({ length: 6 }, () => ({ cardId: rune }))],
      },
    });
    const source = game.id("p1", evangel, "board");
    game.energy("p1", 4);
    game.power("p1", rune, 2);
    game.playerOne.play(game.id("p1", vengeance, "hand"), { targets: [[source]] });
    game.resolveChain();
    expect(game.state.cards[source].zone).toBe("trash");
    const tokens = game.ids("p1", recruit, "board");
    expect(tokens).toHaveLength(3);
    for (const token of tokens) expect(game.state.cards[token].location).toBe("p1:base");
  });
});
