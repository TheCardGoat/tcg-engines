import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";
import { setup, play, diplomat } from "../testing/xp-level.ts";
import { expectHunt } from "../testing/hunt.ts";

const card = "unl-094-219";
describe("gemhand-hunter", () => {
  it("gains 1 Might when XP reaches 6", () => {
    const game = setup({ xp: 5, hand: [diplomat], board: [{ cardId: card }] });
    const id = game.id("p1", card),
      before = might(game.state, game.state.cards[id]);
    play(game, diplomat);
    expect(game.state.players.p1.xp).toBe(6);
    expect(might(game.state, game.state.cards[id])).toBe(before + 1);
  });
  it("gains XP on conquer and hold", () => expectHunt("unl-094-219", 1));
});
