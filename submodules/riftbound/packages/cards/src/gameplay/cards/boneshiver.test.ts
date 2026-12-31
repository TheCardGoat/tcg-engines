import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runes, resources, settle, conquer } from "../testing/equipment-triggers.ts";

describe("Boneshiver", () => {
  it("Boneshiver pays its Energy-plus-Power Equip cost and channels an exhausted rune on conquer", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          runeDeck: [runes.mind],
          board: [...resources(), { cardId: "sfd-118-221" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const gear = game.id("p1", "sfd-118-221"),
      unit = game.id("p1", "ogn-219-298", "board"),
      rune = game.id("p1", runes.mind, "runeDeck");
    game.power("p1", runes.body);
    game.playerOne.expectFailure({ type: "activate", card: gear, ability: 0, targets: [[unit]] });
    game.energy("p1", 1);
    game.playerOne.activate(gear, 0, { targets: [[unit]] });
    settle(game);
    conquer(game, unit);
    expect(game.state.cards[rune]).toMatchObject({ zone: "board", ready: false });
  });
});
