import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

const elder = "ogn-065-298";
const monk = "ogn-141-298";
const rune = "ogn-126-298";

describe("Wizened Elder", () => {
  it("gains an additional Might while buffed", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [monk],
        board: [{ cardId: elder }, ...Array.from({ length: 5 }, () => ({ cardId: rune }))],
      },
    });
    const target = game.id("p1", elder, "board");
    const before = might(game.state, game.state.cards[target]);
    game.energy("p1", 4);
    game.power("p1", rune);
    game.playerOne.play(game.id("p1", monk, "hand"));
    game.resolveChain();
    game.playerOne.chooseTargets([[target]]);
    game.resolveChain();
    expect(game.state.cards[target].buff).toBe(1);
    expect(might(game.state, game.state.cards[target])).toBe(before + 2);
  });
});
