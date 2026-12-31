import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import {
  hero,
  kill,
  sword,
  discipline,
  setup,
  cast,
  draws,
  equip,
} from "../testing/death-conditions.ts";

describe("Unsung Hero", () => {
  it.each([
    { buff: 0, boosts: 0, expected: 0 },
    { buff: 1, boosts: 0, expected: 0 },
    { buff: 0, boosts: 1, expected: 0 },
    { buff: 1, boosts: 1, expected: 2 },
    { buff: 0, boosts: 2, expected: 2 },
  ])(
    "Unsung Hero checks Might with $buff buff and $boosts temporary boosts",
    ({ buff, boosts, expected }) => {
      const game = setup({
        hand: [kill, ...Array<string>(boosts).fill(discipline)],
        board: [{ cardId: hero, buff }],
      });
      const id = game.id("p1", hero);
      for (let i = 0; i < boosts; i++) cast(game, discipline, [[id]]);
      const before = draws(game);
      cast(game, kill, [[id]]);
      expect(draws(game) - before).toBe(expected);
    },
  );
  it("Unsung Hero includes attached Equipment before it detaches", () => {
    const game = setup({ hand: [kill], board: [{ cardId: hero }, { cardId: sword }] });
    const id = game.id("p1", hero);
    equip(game, id);
    expect(might(game.state, game.state.cards[id])).toBe(5);
    cast(game, kill, [[id]]);
    expect(draws(game)).toBe(2);
    expect(game.state.cards[game.id("p1", sword)].attachedTo).toBeUndefined();
  });
});
