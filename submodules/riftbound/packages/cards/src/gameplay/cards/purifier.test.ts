import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import {
  purifier,
  unit,
  big,
  blade,
  dirk,
  setup,
  settle,
  cast,
  equip,
  move,
  assault,
} from "../testing/spiritforged-assault.ts";

describe("Purifier", () => {
  it("increases an equipped unit's Might when it attacks", () => {
    const game = setup(
      { legend: purifier, board: [{ cardId: unit }, { cardId: blade }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", unit, "board");
    equip(game, game.id("p1", blade, "board"), attacker);
    const before = might(game.state, game.state.cards[attacker]);
    move(game, attacker);
    settle(game);
    expect(might(game.state, game.state.cards[attacker])).toBe(before + 1);
  });
  it("grants one Assault per attached Equipment, stacking with printed Effect Text", () => {
    const game = setup({
      legend: purifier,
      hand: ["ogn-224-298"],
      board: [{ cardId: unit }, { cardId: blade }, { cardId: dirk }, { cardId: "sfd-t03" }],
    });
    const id = game.id("p1", unit),
      a = game.id("p1", blade),
      b = game.id("p1", dirk);
    expect(assault(game, id)).toBe(0);
    equip(game, a, id);
    expect(assault(game, id)).toBe(1);
    equip(game, b, id);
    expect(assault(game, id)).toBe(4);
    expect(assault(game, a)).toBe(0);
    expect(assault(game, b)).toBe(0);
    cast(game, "ogn-224-298", [[b]]);
    expect(assault(game, id)).toBe(1);
  });
  it("does not grant Assault to unattached gear or unequipped units", () => {
    const game = setup({
      legend: purifier,
      board: [{ cardId: unit }, { cardId: blade }, { cardId: "sfd-t03" }],
    });
    for (const id of [unit, blade, "sfd-t03"]) expect(assault(game, game.id("p1", id))).toBe(0);
  });
  it("uses Equipment control rather than ownership", () => {
    const game = setup({
      legend: purifier,
      board: [{ cardId: unit }, { cardId: blade, owner: "p2" }],
    });
    const id = game.id("p1", unit);
    equip(game, game.id("p1", blade), id);
    expect(assault(game, id)).toBe(1);
  });
  it.each(["p1", "p2"] as const)(
    "the grant follows the Equipment controller when its unit is stolen (Purifier %s)",
    (player) => {
      const game = setup(
        { ...(player === "p1" ? { legend: purifier } : {}), hand: ["ogn-203-298"] },
        {
          ...(player === "p2" ? { legend: purifier } : {}),
          board: [{ cardId: unit, location: "battlefield:0" }, { cardId: blade }],
        },
      );
      game.playerOne.endTurn();
      settle(game);
      const id = game.id("p2", unit, "board"),
        gear = game.id("p2", blade);
      equip(game, gear, id, "p2");
      game.playerTwo.endTurn();
      settle(game);
      cast(game, "ogn-203-298", [[id]]);
      expect(game.state.cards[id].controller).toBe("p1");
      expect(game.state.cards[gear].controller).toBe("p2");
      expect(assault(game, id)).toBe(player === "p2" ? 1 : 0);
    },
  );
});
