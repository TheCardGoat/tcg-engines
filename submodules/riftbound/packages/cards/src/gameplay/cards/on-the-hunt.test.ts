import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { blade, unitId, small, fields, resources, cast } from "../testing/spiritforged-spells.ts";

describe("On the Hunt", () => {
  it("On the Hunt readies friendly units everywhere without readying gear or enemies", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-204-221"],
          board: [
            ...resources(),
            { cardId: unitId, ready: false },
            { cardId: small, ready: false, location: "battlefield:0" },
            { cardId: blade, ready: false },
          ],
        },
        p2: { board: [{ cardId: unitId, ready: false }] },
      },
      fields,
    );
    cast(game, "sfd-204-221");
    for (const id of [unitId, small]) expect(game.state.cards[game.id("p1", id)].ready).toBe(true);
    expect(game.state.cards[game.id("p1", blade)].ready).toBe(false);
    expect(game.state.cards[game.id("p2", unitId)].ready).toBe(false);
  });
});
