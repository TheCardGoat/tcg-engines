import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
describe("Dark Child, Starter", () => {
  it("readies two chosen runes when the turn ends", () => {
    const legend = "ogs-017-024",
      rune = "ogn-007-298";
    const game = new RiftboundTestEngine({
      p1: { legend, board: Array.from({ length: 3 }, () => ({ cardId: rune })) },
    });
    game.energy("p1", 3);
    game.playerOne.endTurn();
    const runes = game.ids("p1", rune, "board"),
      chosen = runes.slice(0, 2);
    game.playerOne.chooseTargets([chosen]);
    game.resolveChain();
    expect(chosen.every((id) => game.state.cards[id].ready)).toBe(true);
    expect(game.state.cards[runes[2]].ready).toBe(false);
    expect(game.state.turnPlayer).toBe("p2");
  });
});
