import { describe, expect, it } from "vitest";

import {
  horror,
  small,
  unit,
  discipline,
  setup,
  fund,
  priority,
  settle,
} from "../testing/xp-abilities.ts";

describe("Arachnoid Horror", () => {
  it("gains two XP when it conquers or holds", () => {
    const conquering = setup({ board: [{ cardId: horror }] });
    conquering.playerOne.move([conquering.id("p1", horror)], "battlefield:0");
    conquering.pass();
    conquering.pass();
    settle(conquering);
    expect(conquering.state.players.p1.xp).toBe(2);

    const holding = setup({ board: [{ cardId: horror, location: "battlefield:0" }] });
    holding.playerOne.endTurn();
    holding.playerTwo.endTurn();
    settle(holding);
    expect(holding.state.players.p1.xp).toBe(2);
  });
  it.each([0, 1, 2])(
    "permits itself at a battlefield with %i enemies only when one is alone",
    (count) => {
      const game = setup(
        { hand: [horror] },
        {
          board: Array.from({ length: count }, () => ({
            cardId: small,
            location: "battlefield:0" as const,
          })),
        },
      );
      fund(game, horror);
      expect(
        game.attempt("p1", { type: "play", card: game.id("p1", horror), location: "battlefield:0" })
          .ok,
      ).toBe(count === 1);
    },
  );
  it("grants the same permission to friendly units from anywhere on the board", () => {
    const game = setup(
      { hand: [unit], board: [{ cardId: horror }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, unit);
    const id = game.id("p1", unit, "hand");
    game.playerOne.play(id, { location: "battlefield:0" });
    expect(game.state.cards[id].location).toBe("battlefield:0");
  });
  it("does not grant Reaction timing", () => {
    const game = setup(
      { hand: [horror, discipline], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    fund(game, horror);
    fund(game, discipline);
    game.playerOne.play(game.id("p1", discipline), { targets: [[game.id("p1", unit, "board")]] });
    priority(game, "p1");
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", horror),
      location: "battlefield:0",
    });
  });
});
