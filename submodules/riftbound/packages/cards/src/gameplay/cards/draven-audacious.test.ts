import { describe, expect, it } from "vitest";

import { expectDeflectPayment } from "../testing/keywords.ts";
import {
  audacious,
  small,
  big,
  runes,
  setup,
  settle,
  fund,
  cast,
  start,
  fight,
  results,
} from "../testing/combat-win-triggers.ts";

describe("Draven, Audacious", () => {
  it("requires an opponent to pay for Deflect", () => {
    expectDeflectPayment("sfd-148-221");
  });
  it("awards its point before conquest so conquering from six points substitutes a draw", () => {
    const game = setup(
      { points: 6, board: [{ cardId: audacious }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    start(game, [game.id("p1", audacious)]);
    fight(game);
    settle(game);
    expect(game.state.players.p1.points).toBe(7);
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.winner).toBeUndefined();
  });
  it("does not trigger for a Draven elsewhere when allies win", () => {
    const game = setup(
      { board: [{ cardId: audacious }, { cardId: big }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    start(game, [game.id("p1", big)]);
    fight(game);
    settle(game);
    expect(game.state.players.p1.points).toBe(1);
  });
  it("scores for the opponent when killed in combat even if allies survive to win", () => {
    const game = setup(
      { board: [{ cardId: audacious }, { cardId: big }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const draven = game.id("p1", audacious),
      ally = game.id("p1", big);
    start(game, [draven, ally]);
    game.pass();
    game.pass();
    game.playerOne.assignDamage([game.id("p2", big)]);
    game.playerTwo.assignDamage([draven, ally]);
    settle(game);
    expect(game.state.cards[draven].zone).toBe("trash");
    expect(game.state.players.p2.points).toBe(1);
    expect(game.state.players.p1.points).toBe(1);
  });
  it("also pays the opponent when a spell kills Draven during combat", () => {
    const game = setup(
      { board: [{ cardId: audacious }] },
      { hand: ["sfd-164-221"], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const draven = game.id("p1", audacious);
    start(game, [draven]);
    game.pass();
    game.power("p2", runes.fury); // Deflect is in addition to the spell's printed cost.
    cast(game, "sfd-164-221", [[draven]], "p2");
    expect(game.state.cards[draven].zone).toBe("trash");
    expect(game.state.players.p2.points).toBe(1);
    fight(game);
    settle(game);
    expect(results(game)[0]?.player).toBe("p2");
  });
  it("does not pay the opponent for death outside combat", () => {
    const game = setup({ hand: ["ogn-229-298"], board: [{ cardId: audacious }] });
    cast(game, "ogn-229-298", [[game.id("p1", audacious)]]);
    expect(game.state.cards[game.id("p1", audacious)].zone).toBe("trash");
    expect(game.state.players.p2.points).toBe(0);
  });
  it("can score again on the opponent's turn", () => {
    const game = setup(
      { board: [{ cardId: audacious }] },
      { board: [{ cardId: small, location: "battlefield:0" }, { cardId: small }] },
    );
    start(game, [game.id("p1", audacious)]);
    fight(game);
    settle(game);
    expect(game.state.players.p1.points).toBe(2);
    game.playerOne.endTurn();
    settle(game);
    start(game, [game.id("p2", small, "board")], "battlefield:0", "p2");
    fight(game);
    settle(game);
    expect(game.state.players.p1.points).toBe(3);
    expect(results(game)).toHaveLength(2);
  });
  it("only scores for the first combat it wins in the turn", () => {
    const game = setup(
      { hand: ["ogn-173-298"], board: [{ cardId: audacious }] },
      {
        board: [
          { cardId: small, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
        ],
      },
    );
    const draven = game.id("p1", audacious);
    start(game, [draven]);
    fight(game);
    settle(game);
    expect(game.state.players.p1.points).toBe(2);
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298", "hand"), {
      targets: [[draven]],
      destinations: ["p1:base"],
    });
    settle(game);
    start(game, [draven], "battlefield:1");
    fight(game);
    settle(game);
    expect(results(game)).toHaveLength(2);
    expect(game.state.players.p1.points).toBe(3);
  });
});
