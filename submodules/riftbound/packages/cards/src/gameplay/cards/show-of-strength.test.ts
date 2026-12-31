import { describe, expect, it } from "vitest";

import { blade, unitId, small, fund, cast, equip, setup } from "../testing/spiritforged-spells.ts";

describe("Show of Strength", () => {
  it("Show of Strength counts current friendly Mighty units, including Equipment bonuses", () => {
    const game = setup(["sfd-106-221", "sfd-034-221"]),
      unit = game.id("p1", unitId),
      second = game.id("p1", small);
    equip(game, game.id("p1", blade), unit);
    equip(game, game.id("p1", "sfd-161-221"), second);
    const deck = game.state.players.p1.deck.length;
    cast(game, "sfd-106-221");
    expect(game.state.players.p1.deck).toHaveLength(deck - 2);
  });
  it("Show of Strength recalculates Mighty after a response removes the unit", () => {
    const game = setup(["sfd-106-221", "ogn-104-298"]),
      unit = game.id("p1", unitId);
    equip(game, game.id("p1", blade), unit);
    const deck = game.state.players.p1.deck.length;
    fund(game, "sfd-106-221");
    game.playerOne.play(game.id("p1", "sfd-106-221"));
    cast(game, "ogn-104-298", [[unit]]);
    expect(game.state.players.p1.deck).toHaveLength(deck);
  });
});
