import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Mystic Poro", () => {
  it.each([false, true])("may recycle the top card when played: %s", (recycle) => {
    const rune = "ogn-166-298";
    const game = new RiftboundTestEngine({
      p1: { hand: ["ogn-171-298"], board: [{ cardId: rune }, { cardId: rune }] },
    });
    const top = game.state.players.p1.deck[0];
    game.energy("p1", 2);
    game.playerOne.play(game.id("p1", "ogn-171-298", "hand"));
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", options: [top] });
    game.playerOne.chooseCards(recycle ? [top] : []);
    game.resolveChain();
    expect(recycle ? game.state.players.p1.deck.at(-1) : game.state.players.p1.deck[0]).toBe(top);
  });
});
