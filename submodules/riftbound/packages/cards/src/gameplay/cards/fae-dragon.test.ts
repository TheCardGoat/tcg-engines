import { describe, expect, it } from "vitest";

import {
  dragon,
  unit,
  gold,
  hunter,
  lee,
  setup,
  settle,
  cast,
  select,
} from "../testing/spiritforged-event-triggers.ts";

describe("buffs up to", () => {
  it("buffs up to four distinct friendly units including itself", () => {
    const game = setup(
      { hand: [dragon], board: [{ cardId: unit }, { cardId: unit, buff: 1 }, { cardId: lee }] },
      { board: [{ cardId: unit }] },
    );
    cast(game, dragon);
    const targets = [...game.ids("p1", unit, "board"), game.id("p1", lee), game.id("p1", dragon)];
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[targets[0], targets[0]]] });
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", unit, "board")]],
    });
    select(game, [targets]);
    expect(targets.map((id) => game.state.cards[id].buff)).toEqual([1, 1, 1, 1]);
    expect(game.ids("p1", gold)).toHaveLength(0);
  });
  it("produces one exhausted Gold per buff spent as a play cost, including multiple buffs on one unit", () => {
    const game = setup({ hand: [hunter], board: [{ cardId: dragon }, { cardId: lee, buff: 3 }] });
    const id = game.id("p1", lee);
    game.energy("p1", 4);
    game.playerOne.play(game.id("p1", hunter), { accelerate: true, costs: [[id, id, id]] });
    settle(game);
    expect(game.state.cards[id].buff).toBe(0);
    const tokens = game.ids("p1", gold, "board");
    expect(tokens).toHaveLength(3);
    expect(tokens.every((id) => !game.state.cards[id].ready)).toBe(true);
  });
});
