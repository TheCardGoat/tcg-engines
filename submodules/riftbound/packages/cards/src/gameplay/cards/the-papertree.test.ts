import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { hold } from "../testing/field-trigger.ts";
describe("The Papertree", () => {
  it("channels an exhausted rune for each player when held", () => {
    const rune = "ogn-126-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: "ogn-219-298", location: "battlefield:0" }],
          runeDeck: [rune, rune, rune],
        },
        p2: { runeDeck: [rune, rune, rune] },
      },
      ["sfd-219-221", "ogn-278-298"],
    );
    const enemyRune = game.state.players.p2.runeDeck[2];
    hold(game);
    expect(game.state.cards[enemyRune]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.players.p1.runeDeck).toHaveLength(0);
  });
});
