import { expectHunt } from "../testing/hunt.ts";
import { describe, expect, it } from "vitest";

import { kha, unit, setup, settle } from "../testing/xp-level.ts";

describe("Kha'Zix spends", () => {
  it("Kha'Zix spends XP at finalization, then deals its Might on resolution", () => {
    const game = setup(
      { xp: 3, board: [{ cardId: kha }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const enemy = game.id("p2", unit);
    game.playerOne.move([game.id("p1", kha)], "battlefield:0");
    settle(game);
    game.playerOne.chooseTargets([[enemy]]);
    expect(game.state.players.p1.xp).toBe(0);
    expect(game.state.cards[enemy].zone).toBe("board");
    settle(game);
    expect(game.state.cards[enemy].zone).toBe("trash");
  });
  it("gains XP on conquer and hold", () => expectHunt("unl-119-219", 1));
});
