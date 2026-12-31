import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Combat Experience", () => {
  it.each([0, 6])("gives the level-dependent Might bonus at %s XP", (xp) => {
    const card = "unl-031-219",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { xp, hand: [card], board: [...resources(), { cardId: unit }] } },
      fields,
    );
    const target = game.id("p1", unit, "board"),
      before = might(game.state, game.state.cards[target]);
    play(game, card, [[target]]);
    settle(game);
    expect(might(game.state, game.state.cards[target])).toBe(before + (xp >= 6 ? 3 : 1));
  });
});
