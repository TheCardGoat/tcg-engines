import { describe, expect, it } from "vitest";

import { yeti, vi, unit, small, setup, settle, combat } from "../testing/beginning-death-excess.ts";

describe("Piltover Enforcer", () => {
  for (const targetPlayer of ["p1", "p2"] as const)
    it(`Piltover Enforcer may ready a ${targetPlayer} unit`, () => {
      const game = setup(
        { legend: vi, board: [{ cardId: yeti }, { cardId: unit, ready: false }] },
        {
          board: [
            { cardId: small, location: "battlefield:0" },
            { cardId: unit, ready: false },
          ],
        },
      );
      const target = game.id(targetPlayer, unit, "board"),
        legend = game.id("p1", vi);
      combat(game, [game.id("p1", yeti)]);
      expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      expect(game.state.cards[legend].ready).toBe(true);
      game.playerOne.chooseTargets([[target]], { payCost: true });
      expect(game.state.cards[legend].ready).toBe(false);
      expect(game.state.cards[target].ready).toBe(false);
      settle(game);
      expect(game.state.cards[target].ready).toBe(true);
    });
  it("Piltover Enforcer may decline without exhausting", () => {
    const game = setup(
      { legend: vi, board: [{ cardId: yeti }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    combat(game, [game.id("p1", yeti)]);
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.state.cards[game.id("p1", vi)].ready).toBe(true);
  });
  it("does not offer Piltover Enforcer with only two excess", () => {
    const game = setup(
      { legend: vi, board: [{ cardId: yeti }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    combat(game, [game.id("p1", yeti)]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p1", vi)].ready).toBe(true);
  });
});
