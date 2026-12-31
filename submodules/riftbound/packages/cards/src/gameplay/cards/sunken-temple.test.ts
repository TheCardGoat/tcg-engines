import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { conquer } from "../testing/field-trigger.ts";
describe("Sunken Temple", () => {
  it("offers a paid draw after conquering with a Mighty unit", () => {
    const unit = "ogn-088-298",
      rune = "ogn-126-298";
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: unit }, { cardId: rune }] } }, [
      "sfd-218-221",
      "ogn-278-298",
    ]);
    const top = game.state.players.p1.deck[0];
    conquer(game, game.id("p1", unit, "board"));
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    game.energy("p1", 1);
    game.playerOne.chooseTargets([], { payCost: true });
    game.resolveChain();
    expect(game.state.players.p1.hand).toEqual([top]);
  });
  it("does not offer a draw when no conquering unit is Mighty", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: unit }] } }, [
      "sfd-218-221",
      "ogn-278-298",
    ]);
    conquer(game, game.id("p1", unit, "board"));
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.hand).toHaveLength(0);
  });
});
