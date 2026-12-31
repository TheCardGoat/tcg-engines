import { describe, expect, it } from "vitest";

import { ripper, gold, big, setup, settle } from "../testing/unleashed-foundations.ts";

describe("Bloodharbor Ripper", () => {
  it("Bloodharbor Ripper returns a friendly battlefield unit and plays an exhausted Gold", () => {
    const game = setup({ legend: ripper, board: [{ cardId: big, location: "battlefield:0" }] });
    const legend = game.id("p1", ripper),
      target = game.id("p1", big),
      energy = game.state.players.p1.energy;
    game.playerOne.activate(legend, 0, { targets: [[target]] });
    expect(game.state.players.p1.energy).toBe(energy - 1);
    expect(game.state.cards[legend].ready).toBe(false);
    settle(game);
    expect(game.state.cards[target].zone).toBe("hand");
    expect(game.state.cards[game.id("p1", gold)]).toMatchObject({
      zone: "board",
      ready: false,
      location: "p1:base",
    });
  });
});
