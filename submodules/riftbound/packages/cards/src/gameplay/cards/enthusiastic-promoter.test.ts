import { describe, expect, it } from "vitest";

import { keyword } from "../../../../engine/src/index.ts";

import { expectBacklineAssignment } from "../testing/keywords.ts";
import { small, id, setup, end, conquer } from "../testing/unleashed-combat-utility.ts";

describe("Enthusiastic Promoter", () => {
  it("is assigned combat damage after other defenders", () => {
    expectBacklineAssignment("unl-043-219");
  });
  it("Enthusiastic Promoter buffs itself and other units here on hold, not conquest", () => {
    const game = setup({ board: [{ cardId: id(43) }, { cardId: small }] });
    const promoter = game.id("p1", id(43));
    conquer(game, promoter);
    expect(game.state.cards[promoter].buff).toBe(0);
    end(game);
    end(game);
    expect(game.state.cards[promoter].buff).toBe(1);
    expect(game.state.cards[game.id("p1", small, "board")].buff).toBe(0);
    expect(keyword(game.state, game.state.cards[promoter], "backline")).toBe(1);
  });
  it("Enthusiastic Promoter does not stack a second buff on already buffed units", () => {
    const game = setup({
      board: [
        { cardId: id(43), location: "battlefield:0", buff: 1 },
        { cardId: small, location: "battlefield:0" },
      ],
    });
    end(game);
    end(game);
    expect(game.state.cards[game.id("p1", id(43))].buff).toBe(1);
    expect(game.state.cards[game.id("p1", small, "board")].buff).toBe(1);
  });
});
