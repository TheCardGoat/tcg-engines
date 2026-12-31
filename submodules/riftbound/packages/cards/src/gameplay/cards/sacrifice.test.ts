import { describe, expect, it } from "vitest";

import { might, hasSuggestedAction } from "../../../../engine/src/index.ts";

import {
  sacrifice,
  unit,
  big,
  sprite,
  discipline,
  hourglass,
  wall,
  runes,
  setup,
  settle,
  cast,
  play,
  draws,
} from "../testing/unleashed-draw-recovery.ts";

describe("Sacrifice Mighty payment", () => {
  for (const buff of [0, 1])
    it(`requires five current Might before paying (buff ${buff})`, () => {
      const game = setup({
        hand: [sacrifice],
        board: [{ cardId: unit, buff }],
        runeDeck: [runes.order],
      });
      game.energy("p1", 1);
      const victim = game.id("p1", unit, "board"),
        spell = game.id("p1", sacrifice, "hand");
      const action = { type: "play" as const, card: spell, costs: [[victim]] };
      const before = game.state;
      expect(game.attempt("p1", action).ok).toBe(!!buff);
      expect(
        hasSuggestedAction(game.state, "p1", (a) => a.type === "play" && a.card === spell),
      ).toBe(!!buff);
      expect(game.state).toEqual(before);
      if (!buff) return;
      game.act("p1", action);
      expect(game.state.cards[victim].zone).toBe("trash");
      expect(draws(game)).toBe(0);
      settle(game);
      expect(draws(game)).toBe(2);
      const channels = game.state.events.filter((e) => e.type === "channel");
      expect(channels).toHaveLength(1);
      expect(game.state.cards[channels[0].card!].ready).toBe(false);
    });
  it("uses temporary Might rather than printed Might", () => {
    const game = setup({ hand: [sacrifice, discipline], board: [{ cardId: unit }] });
    const victim = game.id("p1", unit, "board");
    cast(game, discipline, [[victim]]);
    expect(might(game.state, game.state.cards[victim])).toBe(6);
    play(game, sacrifice, { costs: [[victim]] });
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(draws(game)).toBe(3);
  });
  it("can kill a Mighty token but cannot use an enemy unit", () => {
    const game = setup(
      { hand: [sacrifice], board: [{ cardId: sprite, buff: 1 }, { cardId: "unl-077-219" }] },
      { board: [{ cardId: big }] },
    );
    game.energy("p1", 1);
    const spell = game.id("p1", sacrifice, "hand"),
      token = game.id("p1", sprite, "board");
    game.playerOne.expectFailure({
      type: "play",
      card: spell,
      costs: [[game.id("p2", big, "board")]],
    });
    game.playerOne.play(spell, { costs: [[token]] });
    settle(game);
    expect(game.state.cards[token].zone).toBe("removed");
    expect(draws(game)).toBe(2);
  });
  it("a replacement still satisfies the kill cost under Core 203.2", () => {
    const game = setup({ hand: [sacrifice], board: [{ cardId: big }, { cardId: hourglass }] });
    const victim = game.id("p1", big, "board"),
      replacement = game.id("p1", hourglass, "board");
    play(game, sacrifice, { costs: [[victim]] });
    expect(game.state.cards[victim]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.cards[replacement].zone).toBe("trash");
    expect(draws(game)).toBe(2);
  });
  it("rejects a printed Mighty unit whose current Might has been reduced below five", () => {
    const game = setup({ hand: [sacrifice, "unl-066-219"], board: [{ cardId: big }] });
    const victim = game.id("p1", big, "board");
    cast(game, "unl-066-219", [[victim]]);
    game.energy("p1", 1);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", sacrifice, "hand"),
      costs: [[victim]],
    });
  });
  it("does not refund the killed unit when countered", () => {
    const game = setup(
      { hand: [sacrifice], board: [{ cardId: big }], runeDeck: [runes.order] },
      { hand: [wall] },
    );
    game.energy("p1", 1);
    const spell = game.id("p1", sacrifice, "hand"),
      victim = game.id("p1", big, "board");
    game.playerOne.play(spell, { costs: [[victim]] });
    cast(game, wall, [[spell]], "p2");
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(draws(game)).toBe(0);
    expect(game.state.players.p1.runeDeck).toHaveLength(1);
  });
});
