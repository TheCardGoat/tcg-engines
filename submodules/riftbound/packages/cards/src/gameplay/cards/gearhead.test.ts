import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import {
  fields,
  runes,
  resources,
  settle,
  fund,
  equip,
  shot,
} from "../testing/attachment-actions.ts";

describe("Gearhead", () => {
  it("Gearhead doubles only printed Equipment Might Bonuses, not appended Brutalizer text", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-011-221"],
          board: [
            ...resources(),
            { cardId: "sfd-068-221" },
            { cardId: "sfd-161-221" },
            { cardId: "sfd-042-221" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "sfd-068-221"),
      sword = game.id("p1", "sfd-161-221");
    equip(game, "sfd-161-221", unit);
    expect(might(game.state, game.state.cards[unit])).toBe(9);
    equip(game, "sfd-042-221", unit);
    expect(might(game.state, game.state.cards[unit])).toBe(13);
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    expect(might(game.state, game.state.cards[unit])).toBe(11);
    shot(game, unit, sword, 1);
    expect(might(game.state, game.state.cards[unit])).toBe(5);
  });
  it("Gearhead's Accelerate payment uses Mind and enters ready", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-068-221"], board: resources() } },
      fields,
    );
    fund(game, "sfd-068-221");
    game.energy("p1", 1);
    game.power("p1", runes.mind);
    game.playerOne.play(game.id("p1", "sfd-068-221"), { accelerate: true });
    settle(game);
    expect(game.state.cards[game.id("p1", "sfd-068-221")].ready).toBe(true);
  });
});
