import { describe, expect, it } from "vitest";

import {
  star,
  dredge,
  brittle,
  small,
  gear,
  runes,
  setup,
  settle,
} from "../testing/stargazer-twilight-step.ts";

describe("Stargazer", () => {
  it.each([1, 2, 3])(
    "reduces Flow costs with %i copies but preserves one Energy minimum",
    (copies) => {
      const game = setup({
          trash: [brittle],
          board: [...Array.from({ length: copies }, () => ({ cardId: star })), { cardId: gear }],
        }),
        id = game.id("p1", brittle, "trash");
      game.energy("p1", copies === 1 ? 2 : 1);
      game.power("p1", runes.fury);
      game.playerOne.play(id, { targets: [[game.id("p1", gear, "board")]] });
      settle(game);
      expect(game.state.cards[id].zone).toBe("banished");
      expect(game.state.players.p1.energy).toBe(0);
    },
  );
  it("does not reduce a two-Energy Flow spell to zero", () => {
    const game = setup({ trash: [dredge] }),
      id = game.id("p1", dredge, "trash");
    game.playerOne.expectFailure({ type: "play", card: id });
    game.energy("p1", 1);
    game.playerOne.play(id);
    settle(game);
    expect(game.state.cards[id].zone).toBe("banished");
  });
  it("does not discount the same spell from hand", () => {
    const game = setup({ hand: [dredge] }),
      id = game.id("p1", dredge, "hand");
    game.energy("p1", 1);
    game.playerOne.expectFailure({ type: "play", card: id });
    game.energy("p1", 1);
    game.playerOne.play(id);
    settle(game);
    expect(game.state.cards[id].zone).toBe("trash");
  });
  it("does not use an opponent's Stargazer", () => {
    const game = setup({ trash: [dredge], board: [] }, { board: [{ cardId: star }] }),
      id = game.id("p1", dredge, "trash");
    game.energy("p1", 1);
    game.playerOne.expectFailure({ type: "play", card: id });
  });
  it("discounts Flow granted by Kennen", () => {
    const kennen = "ven-113-166",
      wallop = "ogn-146-298",
      game = setup({
        trash: [wallop],
        board: [{ cardId: star }, { cardId: kennen }, { cardId: small, ready: false }],
      }),
      id = game.id("p1", wallop, "trash");
    game.playerOne.move([game.id("p1", kennen, "board")], "battlefield:0");
    settle(game, true);
    game.playerOne.chooseTargets([[id]]);
    settle(game, true);
    game.energy("p1", 1);
    game.playerOne.play(id, { targets: [[game.id("p1", small, "board")]] });
    settle(game);
    expect(game.state.cards[id].zone).toBe("banished");
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("does not waive Flow's Power requirement", () => {
    const game = setup({ trash: [brittle], board: [{ cardId: star }, { cardId: gear }] }),
      id = game.id("p1", brittle, "trash");
    game.energy("p1", 2);
    game.playerOne.expectFailure({
      type: "play",
      card: id,
      targets: [[game.id("p1", gear, "board")]],
    });
  });
});
