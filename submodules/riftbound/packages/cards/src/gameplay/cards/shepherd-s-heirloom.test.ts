import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import { heirloom, unit, setup, settle, play } from "../testing/xp-level.ts";

describe("Shepherd's Heirloom", () => {
  it("Shepherd's Heirloom gains XP on play and spends it to Equip", () => {
    const game = setup({ hand: [heirloom], board: [{ cardId: unit }] });
    play(game, heirloom);
    expect(game.state.players.p1.xp).toBe(1);
    const gear = game.id("p1", heirloom),
      host = game.id("p1", unit);
    game.playerOne.activate(gear, 0, { targets: [[host]] });
    settle(game);
    expect(game.state.players.p1.xp).toBe(0);
    expect(game.state.cards[gear].attachedTo?.id).toBe(host);
    expect(might(game.state, game.state.cards[host])).toBe(6);
  });
});
