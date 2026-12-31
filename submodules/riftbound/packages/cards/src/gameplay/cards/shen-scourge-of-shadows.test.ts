import { describe, expect, it } from "vitest";
import { applyAction } from "../../../../engine/src/index.ts";

import { shen, unit, setup, settle } from "../testing/vendetta-calm-support.ts";

describe("Shen, Scourge of Shadows", () => {
  it.each([0, 1, 2])("draws on hold only with exactly one other friendly unit (%i)", (count) => {
    const game = setup({
        board: [
          { cardId: shen, location: "battlefield:0" },
          ...Array.from({ length: count }, () => ({
            cardId: unit,
            location: "battlefield:0" as const,
          })),
        ],
      }),
      before = game.state.players.p1.hand.length;
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.players.p1.hand.length).toBe(before + 1 + Number(count === 1));
  });
  it("ignores allies at another location", () => {
    const game = setup({ board: [{ cardId: shen, location: "battlefield:0" }, { cardId: unit }] }),
      before = game.state.players.p1.hand.length;
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.players.p1.hand.length).toBe(before + 1);
  });
  it("serializes its hold trigger", () => {
    const game = setup({
      board: [
        { cardId: shen, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    expect(game.state.chain.length).toBeGreaterThan(0);
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), game.state.priority, {
      type: "pass",
    });
    expect(result.ok).toBe(true);
  });
});
