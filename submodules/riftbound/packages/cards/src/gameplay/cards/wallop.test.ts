import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { runes, fields } from "../testing/costs.ts";

describe("spends a buff", () => {
  it("spends a buff to ignore Wallop's base cost, but still charges enemy Deflect", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-146-298"], board: [...runes(1), { cardId: "ogn-219-298", buff: 1 }] },
        p2: { board: [{ cardId: "ogn-013-298", ready: false }] },
      },
      fields,
    );
    const card = game.id("p1", "ogn-146-298"),
      buff = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-013-298");
    const action = { type: "play" as const, card, costs: [[buff]], targets: [[enemy]] };
    game.playerOne.expectFailure(action);
    expect(game.state.cards[buff].buff).toBe(1);
    game.power("p1", "ogn-126-298");
    game.act("p1", action);
    expect(game.state.cards[buff].buff).toBe(0);
    game.resolveChain();
    expect(game.state.cards[enemy].ready).toBe(true);
  });
});
