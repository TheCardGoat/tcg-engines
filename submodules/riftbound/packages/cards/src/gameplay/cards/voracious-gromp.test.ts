import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Voracious Gromp", () => {
  it("gains three XP for conquering and for holding", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "unl-100-219" }] } }, [
      "ogn-278-298",
      "ogn-278-298",
    ]);
    const unit = game.id("p1", "unl-100-219", "board");
    game.playerOne.move([unit], "battlefield:0");
    game.pass();
    game.pass();
    game.resolveChain();
    expect(game.state.players.p1.xp).toBe(3);
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    expect(game.state.players.p1.xp).toBe(6);
  });
});
