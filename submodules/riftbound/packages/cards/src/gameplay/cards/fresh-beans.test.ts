import { describe, expect, it } from "vitest";

import { beans, unit, setup, cast, draws, choose } from "../testing/scoring-main-phase.ts";

describe("Fresh Beans", () => {
  it("Fresh Beans may decline without exhausting or drawing", () => {
    const game = setup({ hand: ["ogn-241-298"], board: [{ cardId: beans }, { cardId: unit }] });
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    cast(game, "ogn-241-298");
    choose(game, [], false);
    expect(game.state.cards[game.id("p1", beans)].ready).toBe(true);
    expect(draws(game)).toBe(0);
  });
  it("Fresh Beans does not trigger from an opponent's unit play", () => {
    const game = setup({ board: [{ cardId: beans }, { cardId: unit }] }, { hand: ["ogn-241-298"] });
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    cast(game, "ogn-241-298", [], "p2");
    expect(game.state.prompt).toBeUndefined();
    expect(draws(game)).toBe(0);
  });
  it("Fresh Beans does not trigger on a normal unit play", () => {
    const game = setup({ hand: [unit], board: [{ cardId: beans }] });
    cast(game, unit);
    expect(game.state.prompt).toBeUndefined();
    expect(draws(game)).toBe(0);
  });
  it("Fresh Beans pays exhaust before drawing for a unit played in a showdown", () => {
    const game = setup({ hand: ["ogn-241-298"], board: [{ cardId: beans }, { cardId: unit }] });
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    cast(game, "ogn-241-298");
    expect(game.state.prompt?.type).toBe("targets");
    choose(game);
    expect(game.state.cards[game.id("p1", beans)].ready).toBe(false);
    expect(draws(game)).toBe(1);
  });
});
