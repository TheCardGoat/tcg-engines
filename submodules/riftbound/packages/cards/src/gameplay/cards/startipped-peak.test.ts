import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { runeIds } from "../testing/choices.ts";

describe("Startipped Peak", () => {
  it("channels an extra exhausted rune when its hold effect is accepted", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: "ogn-219-298", location: "battlefield:0" }],
          runeDeck: [runeIds.mind, runeIds.mind, runeIds.mind],
        },
      },
      ["ogn-288-298", "ogn-294-298"],
    );
    const runes = game.ids("p1", runeIds.mind, "runeDeck");
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    game.playerOne.chooseOption(0);
    expect(game.state.cards[runes[0]]).toMatchObject({ zone: "board", ready: false });
    expect(game.state.players.p1.runeDeck).toHaveLength(0);
  });
  it("Startipped Peak may be declined before the normal channel phase continues", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: "ogn-219-298", location: "battlefield:0" }],
          runeDeck: [runeIds.mind, runeIds.mind, runeIds.mind],
        },
      },
      ["ogn-288-298", "ogn-294-298"],
    );
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    expect(game.state.players.p1.runeDeck).toHaveLength(3);
    game.playerOne.chooseOption(1);
    expect(game.state.players.p1.runeDeck).toHaveLength(1);
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.phase).toBe("main");
  });
});
