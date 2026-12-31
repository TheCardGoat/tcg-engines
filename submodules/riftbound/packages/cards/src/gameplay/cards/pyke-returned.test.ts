import { expectBacklineAssignment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import {
  pyke,
  gold,
  kill,
  unit,
  setup,
  cast,
  goldCount,
} from "../testing/unleashed-hidden-champions.ts";

describe("plays exhausted Gold", () => {
  it("plays exhausted Gold in base for an enemy death anywhere, once per turn", () => {
    const game = setup(
      { hand: [kill, kill], board: [{ cardId: pyke, location: "battlefield:0" }] },
      { board: [{ cardId: unit }, { cardId: unit, location: "battlefield:1" }] },
    );
    for (const enemy of game.ids("p2", unit, "board")) cast(game, kill, [[enemy]]);
    expect(goldCount(game)).toBe(1);
    expect(game.state.cards[game.id("p1", gold, "board")]).toMatchObject({
      ready: false,
      location: "p1:base",
    });
  });
  it("requires other units to take combat damage first", () =>
    expectBacklineAssignment("unl-145-219"));
});
