import { describe, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, settle, gold } from "../testing/gold-tokens.ts";

describe("Treasure Hunter", () => {
  it("Treasure Hunter produces Gold at base even when the triggering move reaches a battlefield", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "sfd-130-221" }] } }, fields);
    game.playerOne.move([game.id("p1", "sfd-130-221")], "battlefield:0");
    settle(game);
    gold(game, 1);
  });
});
