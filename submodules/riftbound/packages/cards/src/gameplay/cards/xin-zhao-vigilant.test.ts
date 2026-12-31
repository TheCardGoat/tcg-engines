import { expectTankAssignment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { keyword } from "../../../../engine/src/index.ts";

import { card, unit, small, setup, play } from "../testing/spiritforged-conditional-units.ts";

describe("Xin Zhao", () => {
  it("must be assigned combat damage first", () => expectTankAssignment("sfd-176-221"));
  it.each([0, 1, 2, 3])(
    "Xin Zhao counts %i other units in base, excluding itself and field units",
    (count) => {
      const game = setup({
        hand: [card(176)],
        board: [
          ...Array.from({ length: count }, () => ({ cardId: small })),
          { cardId: unit, location: "battlefield:0" },
        ],
      });
      const id = play(game, card(176));
      expect(game.state.cards[id].ready).toBe(count >= 2);
      expect(keyword(game.state, game.state.cards[id], "tank")).toBe(1);
    },
  );
  it("Xin Zhao may enter ready at a controlled battlefield when two other units are in base", () => {
    const game = setup({
      hand: [card(176)],
      board: [{ cardId: small }, { cardId: small }, { cardId: unit, location: "battlefield:0" }],
    });
    const id = play(game, card(176), [], "battlefield:0");
    expect(game.state.cards[id].ready).toBe(true);
  });
});
