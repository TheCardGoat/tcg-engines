import { describe, expect, it } from "vitest";
import { bird, grounds, yeti, unit, setup, combat } from "../testing/beginning-death-excess.ts";
describe("Trapping Grounds", () => {
  it.each([0, 1])("plays a Bird only with at least three excess damage: %i marked", (marked) => {
    const game = setup(
      { board: [{ cardId: yeti }] },
      { board: [{ cardId: unit, damage: marked, location: "battlefield:0" }] },
      grounds,
    );
    combat(game, [game.id("p1", yeti)]);
    expect(game.ids("p1", bird, "board")).toHaveLength(marked ? 1 : 0);
  });
});
