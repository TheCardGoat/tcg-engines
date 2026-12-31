import { expectBacklineAssignment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { keyword } from "../../../../engine/src/index.ts";

import { leblanc, sprite, setup, end } from "../testing/scoring-main-phase.ts";

describe("suppresses friendly Temporary", () => {
  it("suppresses friendly Temporary at LeBlanc's battlefield without removing the keyword", () => {
    const game = setup({
      board: [
        { cardId: leblanc, location: "battlefield:0" },
        { cardId: sprite, location: "battlefield:0" },
        { cardId: sprite },
        { cardId: sprite, location: "battlefield:1" },
      ],
    });
    const ids = game.ids("p1", sprite, "board");
    end(game);
    end(game);
    expect(game.state.cards[ids[0]].zone).toBe("board");
    expect(keyword(game.state, game.state.cards[ids[0]], "temporary")).toBe(1);
    expect(game.state.cards[ids[1]].zone).toBe("removed");
    expect(game.state.cards[ids[2]].zone).toBe("removed");
  });
  it("requires other units to take combat damage first", () =>
    expectBacklineAssignment("unl-090-219"));
});
