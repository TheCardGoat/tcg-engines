import { describe, expect, it } from "vitest";

import {
  unit,
  sprite,
  retreat,
  runes,
  setup,
  settle,
  fund,
  cast,
  lillia,
} from "../testing/unleashed-entry-movement.ts";

describe("keeps the origin", () => {
  it("keeps the origin when its source returns to hand before resolution", () => {
    const game = setup({
      hand: [retreat],
      board: [{ cardId: lillia }, { cardId: unit, location: "battlefield:0" }],
    });
    const card = game.id("p1", lillia, "board");
    game.playerOne.move([card], "battlefield:0");
    cast(game, retreat, [[card]]);
    expect(game.state.cards[card].zone).toBe("hand");
    expect(game.state.cards[game.id("p1", sprite, "board")].location).toBe("p1:base");
  });
  for (const origin of ["p1:base", "battlefield:0"] as const)
    it(`leaves a ready Sprite at ${origin}`, () => {
      const game = setup({
        board: [
          { cardId: lillia, location: origin },
          { cardId: unit, location: "battlefield:0" },
        ],
      });
      const card = game.id("p1", lillia, "board");
      game.playerOne.move([card], origin === "p1:base" ? "battlefield:0" : "p1:base");
      settle(game);
      expect(game.state.cards[game.id("p1", sprite, "board")]).toMatchObject({
        location: origin,
        ready: true,
      });
      expect(
        game.state.events.filter(
          (e) => e.type === "played" && e.card === game.id("p1", sprite, "board"),
        ),
      ).toHaveLength(1);
    });

  for (const accelerate of [false, true])
    it(`enters ${accelerate ? "ready" : "exhausted"} when Accelerate is ${accelerate ? "paid" : "declined"}`, () => {
      const game = setup({ hand: [lillia] });
      fund(game, lillia);
      if (accelerate) {
        game.energy("p1", 1);
        game.power("p1", runes.mind, 1);
      }
      const card = game.id("p1", lillia, "hand");
      game.playerOne.play(card, { accelerate });
      expect(game.state.cards[card].ready).toBe(accelerate);
      expect(game.ids("p1", sprite, "board")).toHaveLength(0);
    });
});
