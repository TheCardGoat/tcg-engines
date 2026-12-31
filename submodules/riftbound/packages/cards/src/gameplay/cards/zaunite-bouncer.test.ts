import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Zaunite Bouncer", () => {
  it("returns a battlefield unit to its owner's hand when played", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-188-298"], board: resources() },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: unit }] },
      },
      fields,
    );
    const targets = game.ids("p2", unit, "board"),
      field = targets.find((id) => game.state.cards[id].location === "battlefield:0")!,
      base = targets.find((id) => id !== field)!;
    play(game, "ogn-188-298");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[base]] });
    game.playerOne.chooseTargets([[field]]);
    settle(game);
    expect(game.state.cards[field].zone).toBe("hand");
  });
});
