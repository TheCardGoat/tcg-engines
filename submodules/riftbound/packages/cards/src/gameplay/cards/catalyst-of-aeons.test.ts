import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Catalyst of Aeons", () => {
  it.each([0, 1, 2])("channels two runes and draws if fewer were available: %s", (count) => {
    const card = "ogn-138-298",
      rune = "ogn-126-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: [card], board: resources(), runeDeck: Array(count).fill(rune) } },
      fields,
    );
    const runes = game.ids("p1", rune, "runeDeck"),
      top = game.state.players.p1.deck[0];
    play(game, card);
    settle(game);
    for (const id of runes)
      expect(game.state.cards[id]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.players.p1.hand.includes(top)).toBe(count < 2);
  });
});
