import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, equip, count } from "../testing/equipment-keywords.ts";

describe("Boots of Swiftness", () => {
  it("Boots of Swiftness enables battlefield movement and the permission is lost after removal", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-224-298", "ogn-146-298"],
          board: [
            ...resources(),
            { cardId: "sfd-133-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gear = game.id("p1", "sfd-133-221");
    equip(game, gear, unit);
    game.playerOne.move([unit], "battlefield:1");
    game.pass();
    game.pass();
    expect(game.state.cards[gear].location).toBe("battlefield:1");
    play(game, "ogn-224-298", [[gear]]);
    play(game, "ogn-146-298", [[unit]]);
    expect(game.state.cards[unit].ready).toBe(true);
    expect(count(game, unit, "ganking")).toBe(0);
    game.playerOne.expectFailure({ type: "move", cards: [unit], destination: "battlefield:0" });
  });
});
