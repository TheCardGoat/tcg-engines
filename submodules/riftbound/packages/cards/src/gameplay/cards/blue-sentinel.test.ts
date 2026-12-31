import { describe, expect, it } from "vitest";

import { expectCombatMightKeyword } from "../testing/keywords.ts";
import { blue, iascylla, unit, setup, end, choose } from "../testing/scoring-main-phase.ts";

describe("Blue Sentinel", () => {
  it("gains Shield while defending", () => {
    expectCombatMightKeyword(blue, "shield", 2);
  });
  it("Blue Sentinel duplicates the hold delay, but not its Main Phase trigger again", () => {
    const game = setup(
      {
        board: [
          { cardId: iascylla, location: "battlefield:0" },
          { cardId: blue, location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: unit }] },
    );
    end(game);
    end(game);
    let choices = 0;
    while (game.state.prompt?.type === "targets") {
      choose(game, [], false);
      choices++;
    }
    expect(choices).toBe(2);
    expect(game.state.players.p1.power.universal).toBe(2);
  });
});
