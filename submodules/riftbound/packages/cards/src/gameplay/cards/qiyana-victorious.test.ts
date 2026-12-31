import { expectDeflectPayment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds } from "../testing/choices.ts";

describe("Qiyana", () => {
  it("requires extra Power when an opposing spell chooses her", () =>
    expectDeflectPayment("ogn-155-298"));
  it.each([0, 1])(
    "Qiyana's conquer choice %i resolves after the battlefield is scored",
    (option) => {
      const game = new RiftboundTestEngine(
        { p1: { board: [{ cardId: "ogn-155-298" }], runeDeck: [runeIds.body] } },
        fields,
      );
      const rune = game.id("p1", runeIds.body, "runeDeck");
      game.playerOne.move([game.id("p1", "ogn-155-298")], "battlefield:0");
      game.pass();
      game.pass();
      game.resolveChain();
      expect(game.state.players.p1.points).toBe(1);
      expect(game.state.prompt).toMatchObject({ type: "choice", player: "p1" });
      game.playerOne.chooseOption(option);
      expect(game.state.players.p1.hand).toHaveLength(option === 0 ? 1 : 0);
      expect(game.state.cards[rune].zone).toBe(option === 1 ? "board" : "runeDeck");
    },
  );
});
