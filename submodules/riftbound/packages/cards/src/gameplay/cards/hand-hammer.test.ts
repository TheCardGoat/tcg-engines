import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import { hammer, unit, calm, setup, equip } from "../testing/vendetta-calm-support.ts";

describe("Hand Hammer", () => {
  it.each([0, 1, 2])("adds its printed +1 and the exact-one-ally bonus with %i allies", (count) => {
    const game = setup({
        board: [
          { cardId: hammer },
          { cardId: unit, location: "battlefield:0" },
          ...Array.from({ length: count }, () => ({
            cardId: unit,
            location: "battlefield:0" as const,
          })),
        ],
      }),
      target = game.id("p1", unit, "board");
    equip(game, target);
    expect(might(game.state, game.state.cards[target])).toBe(count === 1 ? 7 : 5);
  });
  it("does not grant the conditional bonus at base", () => {
    const game = setup({ board: [{ cardId: hammer }, { cardId: unit }, { cardId: unit }] }),
      target = game.id("p1", unit, "board");
    equip(game, target);
    expect(might(game.state, game.state.cards[target])).toBe(5);
  });
  it("recomputes the bonus when the only ally leaves", () => {
    const game = setup({
        board: [
          { cardId: hammer },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      }),
      targets = Object.values(game.state.cards).filter(
        (c) => c.cardId === unit && c.zone === "board",
      );
    equip(game, targets[0].id);
    expect(might(game.state, game.state.cards[targets[0].id])).toBe(7);
    game.playerOne.move([targets[1].id], "p1:base");
    expect(might(game.state, game.state.cards[targets[0].id])).toBe(5);
  });
  it("rejects an enemy equip target", () => {
    const game = setup({ board: [{ cardId: hammer }] }, { board: [{ cardId: unit }] });
    game.power("p1", calm);
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", hammer, "board"),
      ability: 0,
      targets: [[game.id("p2", unit, "board")]],
    });
  });
});
