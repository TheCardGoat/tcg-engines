import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import { master, diplomat, crowd, unit, setup, play, spend } from "../testing/level-abilities.ts";

describe("Wuju Master", () => {
  for (const xp of [5, 6])
    it(`grants its friendly-unit Might aura at ${xp} XP`, () => {
      const game = setup(
        {
          xp,
          legend: master,
          board: [{ cardId: unit }, { cardId: diplomat, location: "battlefield:0" }],
        },
        { board: [{ cardId: unit }] },
      );
      expect(might(game.state, game.state.cards[game.id("p1", unit)])).toBe(xp === 6 ? 5 : 4);
      expect(might(game.state, game.state.cards[game.id("p1", diplomat)])).toBe(xp === 6 ? 3 : 2);
      expect(might(game.state, game.state.cards[game.id("p2", unit)])).toBe(4);
    });
  for (const xp of [10, 11])
    it(`applies entry readiness at ${xp} XP`, () => {
      const game = setup({ xp, legend: master, hand: [unit] });
      play(game, unit);
      expect(game.state.cards[game.id("p1", unit, "board")].ready).toBe(xp === 11);
    });
  it("spending XP switches off readiness for future entries without exhausting existing units", () => {
    const game = setup({
      xp: 11,
      legend: master,
      hand: [unit, diplomat],
      board: [{ cardId: crowd }],
    });
    play(game, unit);
    const first = game.id("p1", unit, "board");
    spend(game);
    play(game, diplomat);
    expect(game.state.cards[first].ready).toBe(true);
    expect(game.state.cards[game.id("p1", diplomat)].ready).toBe(false);
  });
  it("losing Level 6 can make marked damage lethal in the paying action's cleanup", () => {
    const game = setup({
      xp: 6,
      legend: master,
      board: [{ cardId: unit, damage: 4 }, { cardId: crowd }],
    });
    const victim = game.id("p1", unit);
    spend(game);
    expect(game.state.cards[victim].zone).toBe("trash");
  });
});
