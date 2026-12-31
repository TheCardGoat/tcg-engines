import { describe, expect, it } from "vitest";

import { keyword } from "../../../../engine/src/index.ts";

import {
  machete,
  unit,
  setup,
  settle,
  one,
  end,
  strength,
  equip,
} from "../testing/unleashed-unit-restrictions.ts";

describe("Machete grants", () => {
  it("Machete grants its host Might and Hunt for conquer and hold", () => {
    const game = setup({ board: [{ cardId: machete }, { cardId: unit }] });
    const gear = game.id("p1", machete, "board"),
      host = game.id("p1", unit, "board");
    expect(keyword(game.state, game.state.cards[gear], "hunt")).toBe(0);
    equip(game, gear, host);
    expect(strength(game, host)).toBe(6);
    expect(keyword(game.state, game.state.cards[host], "hunt")).toBe(1);
    game.playerOne.move([host], "battlefield:0");
    one(game);
    settle(game);
    expect(game.state.players.p1.xp).toBe(1);
    end(game);
    end(game);
    expect(game.state.players.p1.xp).toBe(2);
  });
});
