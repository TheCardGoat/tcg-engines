import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { conquer } from "../testing/field-trigger.ts";
describe("Emperor's Dais", () => {
  it("can pay Energy and return a local unit to play a Sand Soldier", () => {
    const unit = "ogn-219-298",
      rune = "ogn-214-298";
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: unit }, { cardId: rune }] } }, [
      "sfd-207-221",
      "ogn-278-298",
    ]);
    const id = game.id("p1", unit, "board");
    conquer(game, id);
    game.energy("p1", 1);
    game.playerOne.chooseTargets([], { costs: [[id]], payCost: true });
    game.resolveChain();
    expect(game.state.cards[id].zone).toBe("hand");
    const soldiers = game.ids("p1", "token:sand-soldier", "board");
    expect(soldiers).toHaveLength(1);
    expect(game.state.cards[soldiers[0]].location).toBe("battlefield:0");
  });
});
