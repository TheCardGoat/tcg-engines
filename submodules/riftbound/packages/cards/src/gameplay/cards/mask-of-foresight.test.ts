import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, settle, strength } from "../testing/conditional-units.ts";

describe("Mask of Foresight", () => {
  it("increases the Might of a unit defending alone", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-088-298" }] },
        p2: {
          board: [{ cardId: "ogn-060-298" }, { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const defender = game.id("p2", "ogn-219-298");
    game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
    settle(game);
    expect(strength(game, defender)).toBe(5);
  });
  it.each([1, 2])("Mask of Foresight triggers only for a lone attacker (group=%i)", (count) => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: "ogn-060-298" },
            ...Array.from({ length: count }, () => ({ cardId: "ogn-219-298" })),
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const attackers = game.ids("p1", "ogn-219-298", "board");
    game.playerOne.move(attackers, "battlefield:0");
    settle(game);
    for (const id of attackers) expect(strength(game, id)).toBe(count === 1 ? 5 : 4);
  });
});
