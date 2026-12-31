import { describe, expect, it } from "vitest";

import {
  dread,
  unit,
  big,
  retreat,
  runes,
  setup,
  settle,
  cast,
  end,
} from "../testing/unleashed-stun-return.ts";

describe("Existential Dread", () => {
  function attacking(stunned = false, two = false) {
    const game = setup(
      { hand: [dread], board: [{ cardId: big, location: "battlefield:0" }] },
      {
        hand: ["ogn-050-298", retreat],
        board: [{ cardId: unit }, ...(two ? [{ cardId: unit }] : [])],
      },
    );
    end(game);
    const targets = game.ids("p2", unit, "board");
    if (stunned) cast(game, "ogn-050-298", [[targets[0]]], "p2");
    game.playerTwo.move(targets, "battlefield:0");
    game.pass();
    return { game, targets };
  }
  for (const stunned of [false, true])
    it(`${stunned ? "returns an already stunned" : "stuns an unstunned"} attacking enemy`, () => {
      const { game, targets } = attacking(stunned);
      cast(game, dread, [[targets[0]]]);
      expect(game.state.cards[targets[0]].zone).toBe(stunned ? "hand" : "board");
      if (!stunned) {
        expect(game.state.cards[targets[0]].stunned).toBe(true);
        game.pass();
        game.pass();
        expect(game.state.prompt).toMatchObject({ type: "damage", player: "p2", amount: 0 });
      }
    });
  it("Repeat can stun and then return the same attacker", () => {
    const { game, targets } = attacking();
    game.energy("p1", 3);
    game.power("p1", runes.chaos, 1);
    game.playerOne.play(game.id("p1", dread, "hand"), {
      repeat: [0],
      targets: [[targets[0]], [targets[0]]],
    });
    settle(game);
    expect(game.state.cards[targets[0]].zone).toBe("hand");
  });
  it("Repeat can choose independent attackers", () => {
    const { game, targets } = attacking(false, true);
    game.energy("p1", 3);
    game.power("p1", runes.chaos, 1);
    game.playerOne.play(game.id("p1", dread, "hand"), {
      repeat: [0],
      targets: targets.map((id) => [id]),
    });
    settle(game);
    expect(
      targets.every((id) => game.state.cards[id].stunned && game.state.cards[id].zone === "board"),
    ).toBe(true);
  });
  it("cannot choose a defender or a unit outside combat", () => {
    const game = setup(
      { hand: [dread], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }, { cardId: unit }] },
    );
    game.energy("p1", 1);
    game.power("p1", runes.chaos, 1);
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    for (const target of [game.id("p2", big, "board"), game.id("p2", unit, "board")])
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", dread, "hand"),
        targets: [[target]],
      });
  });
});
