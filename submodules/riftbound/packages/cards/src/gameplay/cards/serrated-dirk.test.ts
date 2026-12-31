import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play, equip, strength, count } from "../testing/equipment-keywords.ts";

describe("two Serrated", () => {
  it("two Serrated Dirks stack Assault, apply only in attack, and lose one grant when one is destroyed", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-224-298"],
          board: [
            ...resources(),
            { cardId: "sfd-009-221" },
            { cardId: "sfd-009-221" },
            { cardId: "ogn-219-298" },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      gears = game.ids("p1", "sfd-009-221");
    for (const gear of gears) equip(game, gear, unit);
    expect(count(game, unit, "assault")).toBe(4);
    expect(strength(game, unit)).toBe(4);
    game.playerOne.move([unit], "battlefield:0");
    expect(strength(game, unit)).toBe(8);
    play(game, "ogn-224-298", [[gears[0]]]);
    expect(count(game, unit, "assault")).toBe(2);
    expect(strength(game, unit)).toBe(6);
  });
});
