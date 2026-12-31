import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Moonlight Affliction", () => {
  it("reduces a chosen unit's Might by ten for the turn", () => {
    const card = "unl-066-219",
      unit = "ogn-088-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [card], board: resources() }, p2: { board: [{ cardId: unit, buff: 5 }] } },
      fields,
    );
    const target = game.id("p2", unit),
      before = might(game.state, game.state.cards[target]);
    play(game, card, [[target]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(before - 10);
    game.playerOne.endTurn();
    expect(might(game.state, game.state.cards[target])).toBe(before);
  });
});
