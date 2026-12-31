import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { rune, runes } from "../testing/battlefields.ts";

describe("Sigil of the Storm", () => {
  it("Sigil of the Storm recycles a rune without granting power or triggering Karma", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [...runes(2), { cardId: "ogn-235-298" }, { cardId: "ogn-219-298" }] } },
      ["ogn-287-298", "ogn-297-298"],
    );
    const card = game.id("p1", rune, "board");
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.pass();
    game.pass();
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ reason: "recycle", min: 1, max: 1 });
    game.playerOne.chooseCards([card]);
    expect(game.state.cards[card].zone).toBe("runeDeck");
    expect(game.state.players.p1.power).toEqual({});
    expect(game.state.chain).toEqual([]);
  });
});
