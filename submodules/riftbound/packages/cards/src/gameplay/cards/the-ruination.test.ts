import { describe, expect, it } from "vitest";

import {
  small,
  unit,
  big,
  gear,
  id,
  runes,
  setup,
  play,
} from "../testing/unleashed-combat-utility.ts";

describe("The Ruination", () => {
  it("The Ruination kills all units at bases and battlefields while leaving gear and runes", () => {
    const game = setup(
      {
        hand: [id(180)],
        board: [{ cardId: small }, { cardId: unit, location: "battlefield:0" }, { cardId: gear }],
      },
      { board: [{ cardId: small }, { cardId: big, location: "battlefield:1" }] },
    );
    const units = [
      ...game.ids("p1", small, "board"),
      ...game.ids("p1", unit, "board"),
      ...game.ids("p2", small, "board"),
      ...game.ids("p2", big, "board"),
    ];
    play(game, id(180));
    for (const target of units) expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.cards[game.id("p1", gear)].zone).toBe("board");
    expect(game.ids("p1", runes.body, "board").length).toBeGreaterThan(0);
  });
});
