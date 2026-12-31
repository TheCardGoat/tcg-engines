import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Forge of the Future", () => {
  it("plays a Recruit, then can be killed to recycle cards from both trashes", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-212-298"], trash: [unit], board: resources() }, p2: { trash: [unit] } },
      fields,
    );
    const forge = game.id("p1", "ogn-212-298", "hand"),
      cards = [game.id("p1", unit, "trash"), game.id("p2", unit, "trash")];
    play(game, "ogn-212-298");
    settle(game);
    expect(game.ids("p1", "ogn-271-298", "board")).toHaveLength(1);
    game.playerOne.activate(forge, 0, { costs: [[forge]], targets: [cards] });
    settle(game);
    expect(game.state.cards[forge].zone).toBe("trash");
    expect(game.state.players.p1.deck.at(-1)).toBe(cards[0]);
    expect(game.state.players.p2.deck.at(-1)).toBe(cards[1]);
  });
});
