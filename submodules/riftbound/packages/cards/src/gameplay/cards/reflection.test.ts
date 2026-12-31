import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

const reflection = "unl-t06";
const mirror = "unl-200-219";
const copied = "ogn-038-298";
const rune = "ogn-089-298";
const filler = "ogn-219-298";

describe("Reflection", () => {
  it("copies a unit without triggering that unit's play ability", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [mirror],
        deck: [filler],
        board: [{ cardId: copied }, ...Array.from({ length: 5 }, () => ({ cardId: rune }))],
      },
    });
    const original = game.id("p1", copied, "board");
    const top = game.id("p1", filler, "deck");
    game.energy("p1", 3);
    game.power("p1", rune, 2);
    game.playerOne.play(game.id("p1", mirror, "hand"), { targets: [[original]] });
    game.resolveChain();
    const token = game.id("p1", reflection, "board");
    expect(might(game.state, game.state.cards[token])).toBe(
      might(game.state, game.state.cards[original]),
    );
    expect(game.state.cards[top].zone).toBe("deck");
    game.playerOne.move([token], "battlefield:0");
    expect(game.state.cards[token].location).toBe("battlefield:0");
  });
});
