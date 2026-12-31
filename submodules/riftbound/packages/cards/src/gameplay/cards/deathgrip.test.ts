import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import {
  grip,
  blade,
  unitId,
  small,
  runes,
  settle,
  fund,
  cast,
  equip,
  setup,
} from "../testing/spiritforged-spells.ts";

describe("Deathgrip", () => {
  it("kills on resolution, transfers pre-death Might including Equipment, and draws independently", () => {
    const game = setup([grip]),
      first = game.id("p1", unitId),
      second = game.id("p1", small);
    equip(game, game.id("p1", blade), first);
    const deck = game.state.players.p1.deck.length;
    fund(game, grip);
    game.playerOne.play(game.id("p1", grip), { targets: [[first], [second]] });
    expect(game.state.cards[first].zone).toBe("board");
    settle(game);
    expect(game.state.cards[first].zone).toBe("trash");
    expect(might(game.state, game.state.cards[second])).toBe(8);
    expect(game.state.players.p1.deck).toHaveLength(deck - 1);
    game.playerOne.endTurn();
    settle(game);
    expect(might(game.state, game.state.cards[second])).toBe(2);
  });
  it("does not grant Might when Hourglass replaces the kill, but still draws", () => {
    const game = setup([grip], ["ogn-077-298"]),
      first = game.id("p1", unitId),
      second = game.id("p1", small),
      deck = game.state.players.p1.deck.length;
    cast(game, grip, [[first], [second]]);
    expect(game.state.cards[first]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.cards[game.id("p1", "ogn-077-298")].zone).toBe("trash");
    expect(might(game.state, game.state.cards[second])).toBe(2);
    expect(game.state.players.p1.deck).toHaveLength(deck - 1);
  });
  it.each([0, 1])("a returned target (%s) does not prevent the independent draw", (index) => {
    const game = setup([grip, "ogn-104-298"]),
      targets = [game.id("p1", unitId), game.id("p1", small)],
      deck = game.state.players.p1.deck.length;
    fund(game, grip);
    game.playerOne.play(game.id("p1", grip), { targets: targets.map((id) => [id]) });
    cast(game, "ogn-104-298", [[targets[index]]]);
    expect(game.state.players.p1.deck).toHaveLength(deck - 1);
    expect(game.state.cards[targets[0]].zone).toBe(index === 0 ? "hand" : "trash");
    if (index === 0) expect(might(game.state, game.state.cards[targets[1]])).toBe(2);
  });
  it("cannot choose the same friendly unit for both instructions", () => {
    const game = setup([grip]),
      unit = game.id("p1", unitId);
    fund(game, grip);
    expect(
      game.attempt("p1", { type: "play", card: game.id("p1", grip), targets: [[unit], [unit]] }),
    ).toMatchObject({ ok: false, state: game.state });
  });
  it("Repeat does not reuse a previous execution's killed Might when its victim is gone", () => {
    const game = setup([grip], ["sfd-078-221"]),
      first = game.id("p1", unitId),
      second = game.id("p1", small);
    game.power("p1", runes.mind);
    game.playerOne.activate(game.id("p1", "sfd-078-221"), 0);
    settle(game);
    const deck = game.state.players.p1.deck.length;
    game.energy("p1", 4);
    game.playerOne.play(game.id("p1", grip), {
      repeat: [0],
      targets: [[first], [second], [first], [second]],
    });
    settle(game);
    expect(might(game.state, game.state.cards[second])).toBe(6);
    expect(game.state.players.p1.deck).toHaveLength(deck - 2);
  });
});
