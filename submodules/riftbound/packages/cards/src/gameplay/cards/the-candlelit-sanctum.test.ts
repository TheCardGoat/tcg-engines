import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { conquer } from "../testing/field-trigger.ts";
describe("The Candlelit Sanctum", () => {
  it("lets its controller recycle a looked-at card on conquest", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: unit }] } }, [
      "ogn-291-298",
      "ogn-278-298",
    ]);
    const [first, second] = game.state.players.p1.deck;
    conquer(game, game.id("p1", unit, "board"));
    game.playerOne.chooseCards([first], { order: [second] });
    game.resolveChain();
    expect(game.state.players.p1.deck[0]).toBe(second);
    expect(game.state.players.p1.deck.at(-1)).toBe(first);
  });
});
