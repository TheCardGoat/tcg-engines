import { describe, expect, it } from "vitest";

import { diplomat, rose, unit, setup, settle, play } from "../testing/xp-level.ts";

describe("Blood Rose", () => {
  it("Blood Rose can ready an enemy unit by spending XP and exhausting", () => {
    const game = setup(
      { xp: 3, board: [{ cardId: rose }] },
      { board: [{ cardId: unit, ready: false }] },
    );
    game.playerOne.activate(game.id("p1", rose), 0, { targets: [[game.id("p2", unit)]] });
    settle(game);
    expect(game.state.players.p1.xp).toBe(0);
    expect(game.state.cards[game.id("p2", unit)].ready).toBe(true);
  });
  it("Blood Rose offers its Energy payment on friendly unit play", () => {
    const game = setup({ hand: [diplomat], board: [{ cardId: rose }] });
    play(game, diplomat);
    expect(game.state.prompt?.type).toBe("targets");
    const energy = game.state.players.p1.energy;
    game.playerOne.chooseTargets([]);
    settle(game);
    expect(game.state.players.p1.energy).toBe(energy - 1);
    expect(game.state.players.p1.xp).toBe(2);
  });
});
