import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { conquer } from "../testing/field-trigger.ts";
describe("Monastery of Hirana", () => {
  it("can spend a buff to draw on conquest", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: unit, buff: 1 }] } }, [
      "ogn-282-298",
      "ogn-278-298",
    ]);
    const id = game.id("p1", unit, "board"),
      top = game.state.players.p1.deck[0];
    conquer(game, id);
    game.playerOne.chooseTargets([], { costs: [[id]] });
    game.resolveChain();
    expect(game.state.cards[id].buff).toBe(0);
    expect(game.state.players.p1.hand).toEqual([top]);
  });
});
