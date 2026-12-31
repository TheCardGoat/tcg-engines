import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";
import { setup, play, diplomat } from "../testing/xp-level.ts";
import { expectHunt } from "../testing/hunt.ts";

const card = "unl-075-219";
describe("gustwalker", () => {
  it("gains 1 Might when XP reaches 3", () => {
    const game = setup({ xp: 2, hand: [diplomat], board: [{ cardId: card }] });
    const id = game.id("p1", card),
      before = might(game.state, game.state.cards[id]);
    play(game, diplomat);
    expect(game.state.players.p1.xp).toBe(3);
    expect(might(game.state, game.state.cards[id])).toBe(before + 1);
  });
  it("gains XP on conquer and hold", () => expectHunt("unl-075-219", 2));
  it("can move between battlefields after gaining enough XP", () => {
    const game = setup({
      xp: 2,
      hand: [diplomat],
      board: [{ cardId: card, location: "battlefield:0" }],
    });
    const id = game.id("p1", card);
    game.playerOne.expectFailure({ type: "move", cards: [id], destination: "battlefield:1" });
    play(game, diplomat);
    game.playerOne.move([id], "battlefield:1");
    expect(game.state.cards[id].location).toBe("battlefield:1");
  });
});
