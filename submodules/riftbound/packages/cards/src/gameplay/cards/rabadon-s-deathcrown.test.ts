import { describe, expect, it } from "vitest";

import { crown, unit, mech, setup, cast, equip } from "../testing/ornn-equipment.ts";

describe("only adds damage", () => {
  it.each([false, true])("only adds damage while attached (attached=%s)", (attached) => {
    const game = setup(
      { hand: ["ogn-133-298"], board: [{ cardId: crown }, { cardId: unit }] },
      {
        board: [
          { cardId: mech, location: "battlefield:0" },
          { cardId: mech, location: "battlefield:1" },
        ],
      },
    );
    if (attached) equip(game, game.id("p1", crown), game.id("p1", unit, "board"));
    cast(game, "ogn-133-298");
    expect(game.ids("p2", mech).map((id) => game.state.cards[id].damage)).toEqual(
      attached ? [4, 4] : [1, 1],
    );
  });
});
