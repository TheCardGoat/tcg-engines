import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
describe("Sai Scout", () => {
  it.each(["p1:base", "battlefield:0"] as const)(
    "may play to %s and recycle the top card with Vision",
    (location) => {
      const card = "ogn-174-298",
        rune = "ogn-166-298";
      const game = new RiftboundTestEngine(
        { p1: { hand: [card], board: Array.from({ length: 6 }, () => ({ cardId: rune })) } },
        ["ogn-278-298", "ogn-278-298"],
      );
      const scout = game.id("p1", card),
        top = game.state.players.p1.deck[0];
      game.energy("p1", 6);
      game.playerOne.play(scout, { location });
      game.resolveChain();
      expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", options: [top] });
      game.playerOne.chooseCards([top]);
      game.resolveChain();
      expect(game.state.cards[scout]).toMatchObject({ zone: "board", location });
      expect(game.state.players.p1.deck.at(-1)).toBe(top);
    },
  );
});
