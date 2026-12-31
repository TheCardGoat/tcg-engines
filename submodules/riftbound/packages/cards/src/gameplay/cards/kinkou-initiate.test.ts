import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const initiate = "unl-097-219";
const small = "ogn-219-298";
const mighty = "ogn-088-298";
const rune = "ogn-126-298";

describe("Kinkou Initiate", () => {
  it.each([
    [small, false],
    [mighty, true],
  ])("draws only if other friendly units have 5 total Might: %s", (other, draws) => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [initiate],
        deck: [small],
        board: [{ cardId: other }, ...Array.from({ length: 3 }, () => ({ cardId: rune }))],
      },
    });
    const top = game.id("p1", small, "deck");
    game.energy("p1", 3);
    game.playerOne.play(game.id("p1", initiate, "hand"));
    game.resolveChain();
    expect(game.state.cards[top].zone).toBe(draws ? "hand" : "deck");
  });
});
