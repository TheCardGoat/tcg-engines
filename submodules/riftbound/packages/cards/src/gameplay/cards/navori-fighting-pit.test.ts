import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { hold } from "../testing/field-trigger.ts";
describe("Navori Fighting Pit", () => {
  it("buffs a unit at the battlefield when held", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: unit, location: "battlefield:0" }] } },
      ["ogn-283-298", "ogn-278-298"],
    );
    const target = game.id("p1", unit, "board");
    hold(game);
    game.playerOne.chooseTargets([[target]]);
    game.resolveChain();
    expect(game.state.cards[target].buff).toBe(1);
  });
});
