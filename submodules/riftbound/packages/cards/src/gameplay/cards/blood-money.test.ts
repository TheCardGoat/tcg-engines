import { describe, expect, it } from "vitest";

import { money, small, gold, setup, start, cast } from "../testing/turn-spells.ts";

describe("Blood Money", () => {
  for (const player of ["p1", "p2"] as const)
    it(`creates ${player === "p1" ? "two" : "one"} exhausted Gold for a ${player} victim`, () => {
      const game = setup(
        {
          hand: [money],
          board: player === "p1" ? [{ cardId: small, location: "battlefield:0" }] : [],
        },
        { board: player === "p2" ? [{ cardId: small, location: "battlefield:0" }] : [] },
      );
      const victim = game.id(player, small);
      cast(game, money, [[victim]]);
      expect(game.state.cards[victim].zone).toBe("trash");
      const tokens = game.ids("p1", gold, "board");
      expect(tokens).toHaveLength(player === "p1" ? 2 : 1);
      expect(tokens.every((id) => !game.state.cards[id].ready)).toBe(true);
    });
  it("still creates Gold when Hourglass replaces the kill", () => {
    const game = setup(
      { hand: [money] },
      { board: [{ cardId: small, location: "battlefield:0" }, { cardId: "ogn-077-298" }] },
    );
    const victim = game.id("p2", small);
    cast(game, money, [[victim]]);
    expect(game.state.cards[victim].zone).toBe("board");
    expect(game.state.cards[game.id("p2", "ogn-077-298")].zone).toBe("trash");
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
  });
  it("creates no Gold if the target leaves before resolution", () => {
    const game = setup(
      { hand: [money] },
      { hand: ["ogn-104-298"], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const victim = game.id("p2", small);
    start(game, money, [[victim]]);
    cast(game, "ogn-104-298", [[victim]], "p2");
    expect(game.ids("p1", gold, "board")).toHaveLength(0);
  });
  it("rechecks Might after a reaction increases it above two", () => {
    const game = setup(
      { hand: [money] },
      { hand: ["sfd-034-221"], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const victim = game.id("p2", small);
    start(game, money, [[victim]]);
    cast(game, "sfd-034-221", [[victim]], "p2");
    expect(game.state.cards[victim].zone).toBe("board");
    expect(game.ids("p1", gold, "board")).toHaveLength(0);
  });
});
