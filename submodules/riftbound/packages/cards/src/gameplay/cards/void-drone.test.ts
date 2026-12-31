import { describe, expect, it } from "vitest";

import { card, unit, setup, settle, cast } from "../testing/spiritforged-units.ts";

describe("Void Drone", () => {
  it("Void Drone pays its full hand cost and combines an outside-hand discount with Void Rush", () => {
    const fromHand = setup({ hand: [card(10)] });
    const id = fromHand.id("p1", card(10));
    fromHand.energy("p1", 1);
    fromHand.playerOne.expectFailure({ type: "play", card: id });
    fromHand.energy("p1", 2);
    fromHand.playerOne.play(id);
    expect(fromHand.state.players.p1.energy).toBe(0);
    const game = setup({ hand: [card(188)], deck: [card(10), unit] });
    cast(game, card(188));
    expect(game.state.prompt?.type).toBe("inspectDeck");
    const drone = game.id("p1", card(10), "deck");
    game.playerOne.chooseCards([drone]);
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.play(drone);
    expect(game.state.cards[drone].zone).toBe("board");
    expect(game.state.players.p1.energy).toBe(0);
  });
});
