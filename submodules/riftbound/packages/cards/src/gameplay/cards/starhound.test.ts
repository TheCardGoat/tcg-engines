import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Starhound", () => {
  it("returns an eligible animal from its controller's trash", () => {
    const poro = "ogn-052-298",
      other = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: ["unl-167-219"], trash: [poro, other], board: resources() } },
      fields,
    );
    const target = game.id("p1", poro, "trash"),
      invalid = game.id("p1", other, "trash");
    play(game, "unl-167-219");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[invalid]] });
    game.playerOne.chooseTargets([[target]]);
    settle(game);
    expect(game.state.cards[target].zone).toBe("hand");
  });
});
