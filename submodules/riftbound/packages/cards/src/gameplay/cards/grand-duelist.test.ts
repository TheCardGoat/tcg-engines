import { describe, expect, it } from "vitest";

import {
  legend,
  strength,
  unit,
  runes,
  setup,
  settle,
  play,
  payTrigger,
} from "../testing/mighty-transitions.ts";

describe("Grand Duelist", () => {
  it("Grand Duelist may exhaust to channel one rune exhausted", () => {
    const game = setup({
      legend,
      hand: [strength],
      runeDeck: [runes.order],
      board: [{ cardId: unit }],
    });
    play(game, strength, [[game.id("p1", unit, "board")]]);
    const rune = game.id("p1", runes.order, "runeDeck"),
      source = game.id("p1", legend);
    payTrigger(game);
    expect(game.state.cards[source].ready).toBe(false);
    expect(game.state.cards[rune].zone).toBe("runeDeck");
    settle(game);
    expect(game.state.cards[rune]).toMatchObject({ zone: "board", ready: false });
  });
  it("Grand Duelist with no remaining runes does not draw or invent a rune", () => {
    const game = setup({ legend, hand: [strength], board: [{ cardId: unit }] });
    play(game, strength, [[game.id("p1", unit, "board")]]);
    payTrigger(game);
    settle(game);
    expect(game.state.cards[game.id("p1", legend)].ready).toBe(false);
    expect(game.state.events.filter((e) => e.type === "channel" || e.type === "draw")).toHaveLength(
      0,
    );
  });
});
