import { describe, expect, it } from "vitest";

import { card, unit, big, runes, setup, fund, choose } from "../testing/spiritforged-units.ts";

describe("Blast Corps Cadet", () => {
  it("Blast Corps Cadet pays additional Energy and Fury, then targets a battlefield unit", () => {
    const game = setup(
      { hand: [card(13)] },
      { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: big }] },
    );
    fund(game, card(13));
    const id = game.id("p1", card(13));
    const action = { type: "play" as const, card: id, payAdditional: true };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.playerOne.expectFailure(action);
    game.power("p1", runes.mind);
    game.playerOne.expectFailure(action);
    game.power("p1", runes.fury);
    game.act("p1", action);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[game.id("p2", big)]] });
    const target = game.id("p2", unit);
    choose(game, [[target]]);
    expect(game.state.cards[target].damage).toBe(2);
    expect(game.state.players.p1.energy).toBe(0);
  });
});
