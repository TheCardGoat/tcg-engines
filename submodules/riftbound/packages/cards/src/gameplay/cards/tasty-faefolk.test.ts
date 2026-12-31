import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectAccelerate } from "../testing/keywords.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Tasty Faefolk", () => {
  it("can pay Accelerate to enter ready", () => expectAccelerate("ogn-075-298", 7, "ogn-042-298"));
  it("channels two exhausted runes and draws when killed", () => {
    const card = "ogn-075-298",
      rune = "ogn-042-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-229-298"],
          board: [...resources(), { cardId: card }],
          runeDeck: [rune, rune],
        },
      },
      fields,
    );
    const fae = game.id("p1", card, "board"),
      runes = game.ids("p1", rune, "runeDeck"),
      top = game.state.players.p1.deck[0];
    play(game, "ogn-229-298", [[fae]]);
    settle(game);
    expect(game.state.cards[fae].zone).toBe("trash");
    for (const id of runes)
      expect(game.state.cards[id]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.players.p1.hand).toContain(top);
  });
});
