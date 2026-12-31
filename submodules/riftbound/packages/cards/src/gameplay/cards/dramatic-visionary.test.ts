import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Dramatic Visionary", () => {
  it("predicts two cards when killed", () => {
    const card = "unl-062-219",
      game = new RiftboundTestEngine(
        { p1: { hand: ["ogn-229-298"], board: [...resources(), { cardId: card }] } },
        fields,
      );
    const original = [...game.state.players.p1.deck];
    play(game, "ogn-229-298", [[game.id("p1", card)]]);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: original.slice(0, 2) });
    game.playerOne.chooseCards([original[0]], { order: [original[1]] });
    settle(game);
    expect(game.state.players.p1.deck[0]).toBe(original[1]);
    expect(game.state.players.p1.deck.at(-1)).toBe(original[0]);
  });
});
