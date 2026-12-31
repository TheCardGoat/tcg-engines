import { describe, expect, it } from "vitest";

import {
  janna,
  unit,
  setup,
  settle,
  cast,
  move,
  choose,
} from "../testing/spiritforged-movement.ts";

describe("reacts at a controlled", () => {
  it("reacts at a controlled battlefield, heals, then moves the chosen enemy to its base", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { hand: [janna], board: [{ cardId: unit, damage: 3, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", unit, "board"),
      defender = game.id("p2", unit, "board");
    move(game, attacker);
    cast(game, janna, [], "p2", "battlefield:0");
    choose(game, [[attacker]], "p2");
    settle(game);
    expect(game.state.cards[defender].damage).toBe(0);
    expect(game.state.cards[attacker].location).toBe("p1:base");
    const heal = game.state.events.findIndex((e) => e.type === "healed" && e.card === defender),
      movement = game.state.events.findIndex(
        (e) => e.type === "moved" && e.card === attacker && e.location === "p1:base",
      );
    expect(heal).toBeGreaterThan(-1);
    expect(heal).toBeLessThan(movement);
    expect(game.state.cards[game.id("p2", janna)].ready).toBe(false);
  });
});
