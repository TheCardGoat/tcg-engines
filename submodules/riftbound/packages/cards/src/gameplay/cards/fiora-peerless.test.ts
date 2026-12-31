import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Fiora, Peerless", () => {
  it.each([false, true])("doubles her Might in a one-on-one attack only: %s", (alone) => {
    const card = "sfd-110-221",
      ally = "ogn-219-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: card }, ...(alone ? [] : [{ cardId: ally }])] },
        p2: { board: [{ cardId: enemy, location: "battlefield:0" }] },
      },
      fields,
    );
    const fiora = game.id("p1", card),
      before = might(game.state, game.state.cards[fiora]);
    game.playerOne.move(alone ? [fiora] : [fiora, game.id("p1", ally)], "battlefield:0");
    settle(game);
    expect(might(game.state, game.state.cards[fiora])).toBe(before * (alone ? 2 : 1));
  });
});
