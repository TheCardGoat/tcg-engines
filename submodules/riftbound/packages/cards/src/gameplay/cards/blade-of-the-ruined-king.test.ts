import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runes, resources, strength } from "../testing/equipment.ts";

describe("Blade of the Ruined King", () => {
  it("Blade of the Ruined King pays its unit sacrifice before the attachment resolves", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            ...resources(),
            { cardId: "sfd-178-221" },
            { cardId: "ogn-219-298" },
            { cardId: "ogn-044-298" },
          ],
        },
      },
      fields,
    );
    const gear = game.id("p1", "sfd-178-221"),
      unit = game.id("p1", "ogn-219-298", "board"),
      sacrifice = game.id("p1", "ogn-044-298");
    game.power("p1", runes.order);
    const action = { type: "activate" as const, card: gear, ability: 0, targets: [[unit]] };
    game.playerOne.expectFailure(action);
    game.act("p1", { ...action, costs: [[sacrifice]] });
    expect(game.state.cards[sacrifice].zone).toBe("trash");
    expect(strength(game, unit)).toBe(4);
    game.resolveChain();
    expect(strength(game, unit)).toBe(8);
  });
});
