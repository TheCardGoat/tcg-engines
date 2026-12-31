import { describe, expect, it } from "vitest";

import { projectGame } from "../../../../engine/src/index.ts";

import {
  katarina,
  unit,
  hourglass,
  setup,
  settle,
  end,
  choose,
  hide,
} from "../testing/hide-draw-triggers.ts";

describe("readies after a successful hide", () => {
  it("readies after a successful hide without revealing the card", () => {
    const game = setup({
      hand: [hourglass],
      board: [
        { cardId: katarina, ready: false },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    const hidden = game.id("p1", hourglass, "hand"),
      kat = game.id("p1", katarina, "board");
    hide(game);
    expect(game.state.cards[kat].ready).toBe(false);
    const view = JSON.stringify(projectGame(game.state, "p2"));
    expect(view).not.toContain(hourglass);
    expect(view).not.toContain(JSON.stringify(hidden));
    settle(game);
    expect(game.state.cards[kat].ready).toBe(true);
  });
  it("damages an enemy anywhere after a hidden gear resolves", () => {
    const game = setup(
      {
        hand: [hourglass],
        board: [{ cardId: katarina }, { cardId: unit, location: "battlefield:0" }],
      },
      { board: [{ cardId: unit }] },
    );
    hide(game);
    settle(game);
    end(game);
    end(game);
    game.playerOne.play(game.id("p1", hourglass, "hidden"));
    settle(game);
    expect(game.state.prompt?.type).toBe("targets");
    const enemy = game.id("p2", unit, "board");
    choose(game, [[enemy]]);
    expect(game.state.cards[enemy].damage).toBe(2);
  });
});
