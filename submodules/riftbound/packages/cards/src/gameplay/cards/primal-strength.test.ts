import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Primal Strength", () => {
  it("gives the chosen unit seven Might until the turn ends", () => {
    const spell = "ogn-154-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [spell], board: [...resources(), { cardId: unit }] } },
      fields,
    );
    const target = game.id("p1", unit),
      before = might(game.state, game.state.cards[target]);
    play(game, spell, [[target]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(before + 7);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[target])).toBe(before);
  });
});
