import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Cemetery Attendant", () => {
  it("returns a unit from its controller's trash to hand", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-165-298"], trash: [unit], board: resources() }, p2: { trash: [unit] } },
      fields,
    );
    const target = game.id("p1", unit, "trash"),
      enemy = game.id("p2", unit, "trash");
    play(game, "ogn-165-298");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[enemy]] });
    game.playerOne.chooseTargets([[target]]);
    settle(game);
    expect(game.state.cards[target].zone).toBe("hand");
  });
});
