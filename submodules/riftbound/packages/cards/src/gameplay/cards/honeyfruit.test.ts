import { describe, expect, it } from "vitest";
import { hasSuggestedAction } from "../../../../engine/src/index.ts";

import { master, fruit, crowd, setup, play, spend } from "../testing/level-abilities.ts";

describe("Honeyfruit", () => {
  it("enters exhausted despite Wuju Master's unit-only ready aura", () => {
    const game = setup({ xp: 11, legend: master, hand: [fruit] });
    play(game, fruit);
    expect(game.state.cards[game.id("p1", fruit)].ready).toBe(false);
  });
  for (const xp of [5, 6])
    it(`the ordinary Add ability always adds only Power at ${xp} XP`, () => {
      const game = setup({ xp, board: [{ cardId: fruit }] });
      const before = game.state.players.p1.energy;
      game.playerOne.activate(game.id("p1", fruit), 0);
      expect(game.state.players.p1.energy).toBe(before);
      expect(game.state.players.p1.power.universal).toBe(1);
      expect(game.state.chain).toHaveLength(0);
    });
  it("Level 6 enables an immediate Add of one Energy and one universal Power", () => {
    const game = setup({ xp: 6, board: [{ cardId: fruit }] });
    const before = game.state.players.p1.energy;
    game.playerOne.activate(game.id("p1", fruit), 1);
    expect(game.state.players.p1.energy).toBe(before + 1);
    expect(game.state.players.p1.power.universal).toBe(1);
    expect(game.state.cards[game.id("p1", fruit)].ready).toBe(false);
    expect(game.state.chain).toHaveLength(0);
  });
  it("rejects the Level ability below six XP without exhausting or producing resources", () => {
    const game = setup({ xp: 5, board: [{ cardId: fruit }] });
    const before = game.state;
    game.playerOne.expectFailure({ type: "activate", card: game.id("p1", fruit), ability: 1 });
    expect(game.state).toEqual(before);
    expect(
      hasSuggestedAction(
        game.state,
        "p1",
        (action) =>
          action.type === "activate" &&
          action.card === game.id("p1", fruit) &&
          action.ability === 1,
      ),
    ).toBe(false);
  });
  it("spending XP deactivates the improved ability while leaving the ordinary one usable", () => {
    const game = setup({ xp: 6, board: [{ cardId: fruit }, { cardId: crowd }] });
    spend(game);
    const id = game.id("p1", fruit);
    game.playerOne.expectFailure({ type: "activate", card: id, ability: 1 });
    game.playerOne.activate(id, 0);
    expect(game.state.players.p1.power.universal).toBe(1);
  });
});
