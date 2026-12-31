import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, settle } from "../testing/triggers.ts";
describe("Master Yi, Unstoppable", () => {
  it.each([
    [3, 10, 2],
    [6, 8, 1],
    [11, 6, 0],
  ] as const)("can be played at the discount for %s XP", (xp, energy, power) => {
    const card = "unl-059-219",
      rune = "ogn-042-298";
    const game = new RiftboundTestEngine({ p1: { xp, hand: [card], board: resources() } }, fields);
    game.energy("p1", energy);
    if (power) game.power("p1", rune, power);
    const id = game.id("p1", card);
    game.playerOne.play(id);
    settle(game);
    expect(game.state.cards[id].zone).toBe("board");
    expect(game.state.players.p1.energy).toBe(0);
  });
  it.each([15, 16])("blocks an enemy spell only at level sixteen: %s XP", (xp) => {
    const card = "unl-059-219",
      spell = "ogn-058-298",
      rune = "ogn-042-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: [{ cardId: rune }, { cardId: rune }] },
        p2: { xp, board: [{ cardId: card }] },
      },
      fields,
    );
    game.energy("p1", 2);
    const action = {
      type: "play" as const,
      card: game.id("p1", spell),
      targets: [[game.id("p2", card)]],
    };
    expect(game.attempt("p1", action).ok).toBe(xp < 16);
    if (xp < 16) {
      game.act("p1", action);
      settle(game);
      expect(game.state.cards[action.card].zone).toBe("trash");
    }
  });
});
