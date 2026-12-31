import { describe, expect, it } from "vitest";

import {
  card,
  unit,
  small,
  setup,
  settle,
  fund,
  play,
} from "../testing/spiritforged-conditional-units.ts";

describe("Battering Ram", () => {
  it.each([0, 1, 4, 5, 7])(
    "Battering Ram counts %i previously played cards with a one-Energy minimum",
    (played) => {
      const game = setup({ hand: [card(12), ...Array<string>(played).fill(small)] });
      for (let i = 0; i < played; i++) play(game, small);
      expect(game.state.players.p1.played).toBe(played);
      const id = game.id("p1", card(12)),
        cost = Math.max(1, 5 - played);
      game.energy("p1", cost - 1);
      game.playerOne.expectFailure({ type: "play", card: id });
      game.energy("p1", 1);
      game.playerOne.play(id);
      expect(game.state.players.p1.energy).toBe(0);
    },
  );
  it("Battering Ram counts countered finalizations but ignores the opponent's plays", () => {
    const game = setup(
      { hand: [card(12), "ogn-058-298"], board: [{ cardId: unit }] },
      { hand: ["ogn-064-298"] },
    );
    fund(game, "ogn-058-298");
    const spell = game.id("p1", "ogn-058-298");
    game.playerOne.play(spell, { targets: [[game.id("p1", unit)]] });
    game.pass();
    fund(game, "ogn-064-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-064-298"), { targets: [[spell]] });
    settle(game);
    expect(game.state.players.p1.played).toBe(0);
    expect(game.state.players.p2.played).toBe(1);
    game.energy("p1", 3);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", card(12)) });
    game.energy("p1", 1);
    game.playerOne.play(game.id("p1", card(12)));
  });
  it("Battering Ram does not count played tokens or activated abilities", () => {
    const game = setup({ hand: [card(12)], board: [{ cardId: card(168) }] });
    game.playerOne.activate(game.id("p1", card(168)), 0);
    settle(game);
    for (let i = 0; i < 3; i++) game.playerOne.chooseLocation("p1:base");
    expect(game.state.players.p1.played).toBe(0);
    game.energy("p1", 4);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", card(12)) });
  });
  it("Battering Ram's minimum does not create a cost for an explicitly free play", () => {
    const game = setup(
      { hand: [card(200)], board: [{ cardId: card(12) }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", card(12));
    play(game, card(200), [[id], [game.id("p2", unit)]]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    game.playerOne.play(id, { location: "p1:base" });
    expect(game.state.cards[id].zone).toBe("board");
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("Battering Ram's played-card history resets each turn", () => {
    const game = setup({ hand: [card(12), small] });
    play(game, small);
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.energy("p1", 4);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", card(12)) });
  });
});
