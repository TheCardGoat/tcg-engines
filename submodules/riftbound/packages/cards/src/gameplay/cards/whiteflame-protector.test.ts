import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

const protector = "ogn-082-298";
const unit = "ogn-219-298";
const rune = "ogn-042-298";

describe("Whiteflame Protector", () => {
  it("gives a chosen unit +8 Might for the turn when played", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [protector],
        board: [{ cardId: unit }, ...Array.from({ length: 10 }, () => ({ cardId: rune }))],
      },
    });
    const target = game.id("p1", unit, "board");
    const before = might(game.state, game.state.cards[target]);
    game.energy("p1", 8);
    game.power("p1", rune, 2);
    game.playerOne.play(game.id("p1", protector, "hand"));
    game.resolveChain();
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[target]]);
    game.resolveChain();
    expect(might(game.state, game.state.cards[target])).toBe(before + 8);
    game.playerOne.endTurn();
    game.resolveChain();
    expect(might(game.state, game.state.cards[target])).toBe(before);
  });
});
