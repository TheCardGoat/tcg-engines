import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Master Yi, Meditative", () => {
  it("gains four Might when an eighth rune is channeled", () => {
    const card = "ogs-004-024",
      rune = "ogn-126-298",
      spell = "ogn-134-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [spell],
          board: [{ cardId: card }, ...Array.from({ length: 7 }, () => ({ cardId: rune }))],
          runeDeck: [rune],
        },
      },
      fields,
    );
    const yi = game.id("p1", card),
      before = might(game.state, game.state.cards[yi]);
    game.energy("p1", 2);
    game.playerOne.play(game.id("p1", spell));
    settle(game);
    expect(might(game.state, game.state.cards[yi])).toBe(before + 4);
  });
});
