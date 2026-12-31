import { describe, expect, it } from "vitest";

import {
  monch,
  unit,
  prison,
  setup,
  settle,
  cast,
  end,
} from "../testing/unleashed-unit-restrictions.ts";

describe("Monch", () => {
  it("enters ready for two less Energy while an opponent has a stunned unit", () => {
    const game = setup({ hand: [prison, monch] }, { board: [{ cardId: unit }] });
    cast(game, prison, [[game.id("p2", unit, "board")]]);
    game.energy("p1", 4);
    const card = game.id("p1", monch, "hand");
    game.playerOne.play(card);
    settle(game);
    expect(game.state.cards[card]).toMatchObject({ zone: "board", ready: true });
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("a stunned enemy anywhere qualifies and the discount ends when stun expires", () => {
    const game = setup(
      { hand: [prison, monch], board: [] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    cast(game, prison, [[game.id("p2", unit, "board")]]);
    end(game);
    end(game);
    game.energy("p1", 4);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", monch, "hand") });
  });
});
