import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields } from "../testing/costs.ts";

describe("Malzahar", () => {
  it("Malzahar may exhaust and sacrifice himself for immediate resources", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-113-298" }] } }, fields);
    const card = game.id("p1", "ogn-113-298");
    game.playerOne.activate(card, 0, { costs: [[card]] });
    expect(game.state.cards[card].zone).toBe("trash");
    expect(game.state.players.p1.power.universal).toBe(2);
    expect(game.state.chain).toHaveLength(0);
  });
});
