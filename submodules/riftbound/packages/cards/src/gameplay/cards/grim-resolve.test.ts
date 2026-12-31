import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import {
  grim,
  small,
  unit,
  big,
  takeover,
  runes,
  setup,
  priority,
  settle,
  cast,
  fight,
  attack,
} from "../testing/xp-abilities.ts";

describe("Grim Resolve's delayed reward", () => {
  it("gives three Might and gains XP after the chosen unit survives a combat", () => {
    const game = setup(
      { hand: [grim], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const id = game.id("p1", unit, "board");
    cast(game, grim, [[id]]);
    expect(might(game.state, game.state.cards[id])).toBe(7);
    attack(game, [id]);
    fight(game);
    expect(game.state.players.p1.xp).toBe(2);
  });
  it("does not reward a different surviving unit when the chosen unit dies", () => {
    const game = setup(
      { hand: [grim], board: [{ cardId: small }, { cardId: big }] },
      { board: [{ cardId: unit, buff: 2, location: "battlefield:0" }] },
    );
    const id = game.id("p1", small);
    cast(game, grim, [[id]]);
    attack(game, [id, game.id("p1", big)]);
    fight(game);
    expect(game.state.cards[id].zone).toBe("trash");
    expect(game.state.players.p1.xp ?? 0).toBe(0);
  });
  it("expires the reward at end of turn", () => {
    const game = setup(
      { hand: [grim], board: [{ cardId: unit }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const id = game.id("p1", unit, "board");
    cast(game, grim, [[id]]);
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    attack(game, [id]);
    fight(game);
    expect(game.state.players.p1.xp ?? 0).toBe(0);
  });
  it("keeps the XP reward with the spell controller after the unit is stolen", () => {
    const game = setup(
      { hand: [grim], board: [{ cardId: unit }] },
      { hand: [takeover], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const id = game.id("p1", unit, "board"),
      spell = game.id("p2", takeover);
    game.playerOne.endTurn();
    settle(game);
    game.power("p2", runes.mind);
    game.playerTwo.hide(spell, "battlefield:0");
    game.playerTwo.endTurn();
    settle(game);
    cast(game, grim, [[id]]);
    attack(game, [id]);
    priority(game, "p2");
    game.playerTwo.play(spell, { targets: [[id]] });
    settle(game);
    fight(game);
    expect(game.state.cards[id].controller).toBe("p2");
    expect(game.state.players.p1.xp).toBe(2);
    expect(game.state.players.p2.xp ?? 0).toBe(0);
  });
});
