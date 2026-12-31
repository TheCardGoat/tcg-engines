import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";
import { setup, play, diplomat } from "../testing/xp-level.ts";

const card = "unl-098-219";
describe("targonian-visionary", () => {
  it("gains 4 Might when XP reaches 11", () => {
    const game = setup({ xp: 10, hand: [diplomat], board: [{ cardId: card }] });
    const id = game.id("p1", card),
      before = might(game.state, game.state.cards[id]);
    play(game, diplomat);
    expect(game.state.players.p1.xp).toBe(11);
    expect(might(game.state, game.state.cards[id])).toBe(before + 4);
  });
});
