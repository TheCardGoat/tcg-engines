import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Soaring Scout", () => {
  it("channels an exhausted rune when killed", () => {
    const card = "ogn-216-298",
      rune = "ogn-214-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-229-298"], board: [...resources(), { cardId: card }], runeDeck: [rune] },
      },
      fields,
    );
    const target = game.id("p1", card),
      channeled = game.id("p1", rune, "runeDeck");
    play(game, "ogn-229-298", [[target]]);
    settle(game);
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.cards[channeled]).toMatchObject({ zone: "board", ready: false });
  });
});
