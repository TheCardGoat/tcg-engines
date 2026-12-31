import { describe, expect, it } from "vitest";

import type { PlayerFixture } from "../../../../engine/src/index.ts";
import {
  academy,
  unit,
  keeper,
  discipline,
  runes,
  setup,
  settle,
  fund,
  play,
  cast,
  end,
  hold,
} from "../testing/unleashed-battlefield-limits.ts";

describe("The Academy", () => {
  function prepared(hand: string[], extra: PlayerFixture["board"] = []) {
    const game = setup(academy, {
      hand,
      board: [{ cardId: unit, location: "battlefield:0" }, ...extra],
    });
    hold(game);
    return game;
  }
  it("grants the next spell Repeat at its printed base cost", () => {
    const game = prepared([discipline]);
    expect(game.state.players.p1.nextSpellRepeat).toBe(1);
    const target = game.id("p1", unit, "board");
    game.energy("p1", 3);
    const action = {
      type: "play" as const,
      card: game.id("p1", discipline, "hand"),
      repeat: [0],
      targets: [[target], [target]],
    };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
    settle(game);
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(3);
    expect(game.state.players.p1.nextSpellRepeat).toBe(0);
  });
  it("does not consume the grant on unit or gear plays", () => {
    const game = prepared([keeper, "ogn-032-298", discipline]);
    play(game, keeper);
    play(game, "ogn-032-298");
    expect(game.state.players.p1.nextSpellRepeat).toBe(1);
    cast(game, discipline, [[game.id("p1", unit, "board")]]);
    expect(game.state.players.p1.nextSpellRepeat).toBe(0);
  });
  it("consumes the grant on finalization even if Repeat is declined and the spell is countered", () => {
    const game = setup(
      academy,
      { hand: [discipline, discipline], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: ["ogn-064-298"] },
    );
    hold(game);
    const target = game.id("p1", unit, "board");
    fund(game, discipline);
    game.playerOne.play(game.id("p1", discipline, "hand"), { targets: [[target]] });
    expect(game.state.players.p1.nextSpellRepeat).toBe(0);
    cast(game, "ogn-064-298", [[game.id("p1", discipline, "chain")]], "p2");
    game.energy("p1", 4);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", discipline, "hand"),
      targets: [[target], [target]],
      repeat: [0],
    });
  });
  it("stacks with Portal's separately granted Repeat", () => {
    const game = prepared([discipline], [{ cardId: "sfd-078-221" }]);
    game.power("p1", runes.mind, 1);
    game.playerOne.activate(game.id("p1", "sfd-078-221", "board"), 0);
    settle(game);
    const target = game.id("p1", unit, "board");
    game.energy("p1", 6);
    game.playerOne.play(game.id("p1", discipline, "hand"), {
      repeat: [0, 1],
      targets: [[target], [target], [target]],
    });
    settle(game);
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(4);
  });
  it("expires at turn end and does not grant anything on conquer", () => {
    const game = setup(academy, { board: [{ cardId: unit }] });
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    game.pass();
    game.pass();
    expect(game.state.players.p1.nextSpellRepeat ?? 0).toBe(0);
    hold(game);
    expect(game.state.players.p1.nextSpellRepeat).toBe(1);
    end(game);
    expect(game.state.players.p1.nextSpellRepeat).toBe(0);
    expect(game.state.players.p2.nextSpellRepeat ?? 0).toBe(0);
  });
});
