import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectAccelerate } from "../testing/keywords.ts";
import { fields, settle } from "../testing/triggers.ts";

describe("Kai'Sa, Survivor", () => {
  it("may pay Accelerate to enter ready", () => expectAccelerate("ogn-039-298", 4));
  it("draws a card when she conquers a battlefield", () => {
    const card = "ogn-039-298";
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: card }] } }, fields);
    const top = game.state.players.p1.deck[0];
    game.playerOne.move([game.id("p1", card)], "battlefield:0");
    game.pass();
    game.pass();
    settle(game);
    expect(game.state.players.p1.points).toBe(1);
    expect(game.state.players.p1.hand).toContain(top);
  });
});
