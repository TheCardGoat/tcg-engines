import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const pickpocket = "sfd-074-221";
const gear = "ogn-163-298";
const gold = "sfd-t03";
const rune = "ogn-089-298";

describe("Pickpocket", () => {
  it.each([false, true])("may kill a low-cost gear to play an exhausted Gold: %s", (accept) => {
    const game = new RiftboundTestEngine({
      p1: { hand: [pickpocket], board: Array.from({ length: 3 }, () => ({ cardId: rune })) },
      p2: { board: [{ cardId: gear }] },
    });
    const target = game.id("p2", gear, "board");
    game.energy("p1", 3);
    game.playerOne.play(game.id("p1", pickpocket, "hand"));
    game.resolveChain();
    game.playerOne.chooseTargets(accept ? [[target]] : [], { payCost: accept });
    game.resolveChain();
    expect(game.state.cards[target].zone).toBe(accept ? "trash" : "board");
    const tokens = game.ids("p1", gold, "board");
    expect(tokens).toHaveLength(accept ? 1 : 0);
    if (accept)
      expect(game.state.cards[tokens[0]]).toMatchObject({ ready: false, location: "p1:base" });
  });
});
