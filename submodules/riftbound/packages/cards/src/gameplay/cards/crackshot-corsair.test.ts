import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Crackshot Corsair", () => {
  it("deals one damage to a chosen enemy when attacking", () => {
    const card = "ogn-130-298",
      unit = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: card }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      fields,
    );
    const target = game.id("p2", unit);
    game.playerOne.move([game.id("p1", card)], "battlefield:0");
    game.playerOne.chooseTargets([[target]]);
    settle(game);
    expect(game.state.cards[target].damage).toBe(1);
  });
});
