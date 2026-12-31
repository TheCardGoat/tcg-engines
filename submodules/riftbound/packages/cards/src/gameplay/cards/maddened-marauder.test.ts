import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { expectTankAssignment } from "../testing/keywords.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Maddened Marauder", () => {
  it("must be assigned combat damage first", () => expectTankAssignment("ogn-191-298"));
  it("moves a chosen battlefield unit to its base when played", () => {
    const card = "ogn-191-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [card], board: resources() },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      fields,
    );
    const target = game.id("p2", unit);
    play(game, card);
    game.playerOne.chooseTargets([[target]]);
    settle(game);
    expect(game.state.cards[target].location).toBe("p2:base");
  });
});
