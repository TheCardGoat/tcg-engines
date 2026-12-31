import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const blast = "ogs-012-024";
const unit = "ogn-219-298";
const rune = "ogn-214-298";

describe("Blast of Power", () => {
  it("kills a unit at a battlefield, but cannot target a unit at base", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: [blast], board: Array.from({ length: 7 }, () => ({ cardId: rune })) },
      p2: { board: [{ cardId: unit }, { cardId: unit, location: "battlefield:0" }] },
    });
    const [atBase, atBattlefield] = game.ids("p2", unit, "board");
    game.energy("p1", 6);
    game.power("p1", rune);
    const card = game.id("p1", blast, "hand");
    game.playerOne.expectFailure({ type: "play", card, targets: [[atBase]] });
    game.playerOne.play(card, { targets: [[atBattlefield]] });
    game.resolveChain();
    expect(game.state.cards[atBattlefield].zone).toBe("trash");
    expect(game.state.cards[atBase].zone).toBe("board");
  });
});
