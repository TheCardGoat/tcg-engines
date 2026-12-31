import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Harnessed Dragon", () => {
  it("kills an enemy unit when played", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-234-298"], board: [...resources(), { cardId: unit }] },
        p2: { board: [{ cardId: unit }] },
      },
      fields,
    );
    const enemy = game.id("p2", unit, "board"),
      friend = game.id("p1", unit, "board");
    play(game, "ogn-234-298");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[friend]] });
    game.playerOne.chooseTargets([[enemy]]);
    settle(game);
    expect(game.state.cards[enemy].zone).toBe("trash");
  });
});
