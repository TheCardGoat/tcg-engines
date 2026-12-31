import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Call to Glory", () => {
  it("may spend a buff instead of paying its base cost and gives a unit three Might", () => {
    const card = "ogn-207-298",
      fuel = "ogn-219-298",
      unit = "ogn-049-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [card], board: [{ cardId: fuel, buff: 1 }, { cardId: unit }] } },
      fields,
    );
    const spell = game.id("p1", card),
      source = game.id("p1", fuel),
      target = game.id("p1", unit),
      before = might(game.state, game.state.cards[target]);
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[target]] });
    game.playerOne.play(spell, { targets: [[target]], costs: [[source]] });
    settle(game);
    expect(game.state.cards[source].buff).toBe(0);
    expect(might(game.state, game.state.cards[target])).toBe(before + 3);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[target])).toBe(before);
  });
});
