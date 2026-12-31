import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
import { expectHunt } from "../testing/hunt.ts";
describe("Scorchclaw", () => {
  it("gains two XP on conquest and hold", () => expectHunt("unl-016-219", 2));
  it.each([0, 3])("enters ready with increased Might at level three: %s XP", (xp) => {
    const card = "unl-016-219",
      game = new RiftboundTestEngine({ p1: { xp, hand: [card], board: resources() } }, fields);
    const id = game.id("p1", card),
      before = might(game.state, game.state.cards[id]);
    play(game, card);
    settle(game);
    expect(game.state.cards[id].ready).toBe(xp >= 3);
    expect(might(game.state, game.state.cards[id])).toBe(before + (xp >= 3 ? 1 : 0));
  });
});
