import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
describe("Fae Porter", () => {
  it.each([false, true])("may pay Chaos to move a friendly unit to its destination: %s", (pay) => {
    const card = "sfd-125-221",
      unit = "ogn-219-298",
      rune = "ogn-166-298";
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: card }, { cardId: unit }, { cardId: rune }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    const porter = game.id("p1", card, "board"),
      target = game.id("p1", unit, "board");
    if (pay) game.power("p1", rune);
    game.playerOne.move([porter], "battlefield:0");
    game.playerOne.chooseTargets(pay ? [[target]] : [], { payCost: pay });
    game.resolveChain();
    expect(game.state.cards[target].location).toBe(pay ? "battlefield:0" : "p1:base");
  });
});
