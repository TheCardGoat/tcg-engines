import { expectDeflectPayment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { keyword } from "../../../../engine/src/index.ts";

import {
  vi,
  discipline,
  runes,
  setup,
  settle,
  cast,
  end,
  strength,
} from "../testing/unleashed-unit-restrictions.ts";

describe("Vi", () => {
  it("requires Deflect payment from an opposing spell", () => expectDeflectPayment("unl-030-219"));
  it("Vi doubles current Might cumulatively, including buffs, and expires at turn end", () => {
    const game = setup({ board: [{ cardId: vi, buff: 1 }] });
    const source = game.id("p1", vi, "board");
    for (const expected of [8, 16]) {
      game.energy("p1", 2);
      game.power("p1", runes.fury, 1);
      game.playerOne.activate(source, 0);
      settle(game);
      expect(strength(game, source)).toBe(expected);
    }
    expect(keyword(game.state, game.state.cards[source], "deflect")).toBe(1);
    end(game);
    expect(strength(game, source)).toBe(4);
  });
  it("Vi snapshots current Might on resolution after a response", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: vi }] });
    const source = game.id("p1", vi, "board");
    game.energy("p1", 2);
    game.power("p1", runes.fury, 1);
    game.playerOne.activate(source, 0);
    cast(game, discipline, [[source]]);
    expect(strength(game, source)).toBe(10);
  });
});
