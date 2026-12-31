import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const agent = "ogn-178-298";
const vengeance = "ogn-229-298";
const discard = "ogn-219-298";
const draw = "ogn-044-298";
const rune = "ogn-214-298";

describe("Undercover Agent", () => {
  it("discards two cards, then draws two when it dies", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [vengeance, discard, discard],
        deck: [draw, draw],
        board: [{ cardId: agent }, ...Array.from({ length: 6 }, () => ({ cardId: rune }))],
      },
    });
    const source = game.id("p1", agent, "board");
    const discarded = game.ids("p1", discard, "hand");
    const drawn = game.ids("p1", draw, "deck");
    game.energy("p1", 4);
    game.power("p1", rune, 2);
    game.playerOne.play(game.id("p1", vengeance, "hand"), { targets: [[source]] });
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard", min: 2, max: 2 });
    expect(drawn.every((id) => game.state.cards[id].zone === "deck")).toBe(true);
    game.playerOne.chooseCards(discarded);
    game.resolveChain();
    for (const id of discarded) expect(game.state.cards[id].zone).toBe("trash");
    for (const id of drawn) expect(game.state.cards[id].zone).toBe("hand");
  });
});
