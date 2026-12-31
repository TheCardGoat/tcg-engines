import { describe, expect, it } from "vitest";

import {
  map,
  unit,
  setup,
  start,
  cast,
  end,
  draws,
  conquer,
} from "../testing/scoring-main-phase.ts";

describe("Sumpworks Map", () => {
  it("can be played in response on the opponent's turn", () => {
    const game = setup({ hand: [map] }, { hand: ["ogn-058-298"], board: [{ cardId: unit }] });
    end(game);
    start(game, "ogn-058-298", [[game.id("p2", unit, "board")]], "p2");
    cast(game, map);
    expect(game.state.cards[game.id("p1", map)].zone).toBe("board");
  });
  it("Sumpworks Map draws for an opponent's hold before dying at its own Beginning", () => {
    const game = setup(
      { board: [{ cardId: map }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    end(game);
    expect(draws(game)).toBe(1);
    expect(game.state.cards[game.id("p1", map)].zone).toBe("board");
    end(game);
    expect(game.state.cards[game.id("p1", map)].zone).toBe("trash");
  });
  it("Sumpworks Map does not draw for its controller's score", () => {
    const game = setup({ board: [{ cardId: map }, { cardId: unit }] });
    conquer(game, [game.id("p1", unit, "board")]);
    expect(draws(game)).toBe(0);
  });
});
