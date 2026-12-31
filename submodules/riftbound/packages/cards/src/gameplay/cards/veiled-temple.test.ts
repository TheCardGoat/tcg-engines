import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { resources, equip, conquer, settle } from "../testing/equipment-triggers.ts";
describe("Veiled Temple", () => {
  it("can ready and detach friendly Equipment on conquest", () => {
    const unit = "ogn-219-298",
      equipment = "sfd-095-221";
    const game = new RiftboundTestEngine(
      { p1: { board: [...resources(), { cardId: unit }, { cardId: equipment, ready: false }] } },
      ["sfd-221-221", "ogn-278-298"],
    );
    const bearer = game.id("p1", unit, "board"),
      gear = game.id("p1", equipment, "board");
    equip(game, gear, bearer);
    conquer(game, bearer);
    game.playerOne.chooseTargets([[gear]]);
    settle(game);
    game.playerOne.chooseOption(1);
    settle(game);
    expect(game.state.cards[gear]).toMatchObject({
      ready: true,
      attachedTo: undefined,
      location: "p1:base",
    });
  });
});
