import { describe, expect, it } from "vitest";

import { unit, discipline, id, setup, fund } from "../testing/unleashed-combat-utility.ts";

describe("Dragonsoul Sage", () => {
  it("Dragonsoul Sage adds Energy immediately on a closed chain and exhausts", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: unit }] },
      { board: [{ cardId: id(93) }] },
    );
    fund(game, discipline);
    game.playerOne.play(game.id("p1", discipline), { targets: [[game.id("p1", unit, "board")]] });
    if (game.state.priority !== "p2") game.pass();
    const sage = game.id("p2", id(93)),
      chain = game.state.chain.length;
    game.playerTwo.activate(sage, 0);
    expect(game.state.players.p2.energy).toBe(1);
    expect(game.state.cards[sage].ready).toBe(false);
    expect(game.state.chain).toHaveLength(chain);
    game.playerTwo.expectFailure({ type: "activate", card: sage, ability: 0 });
  });
});
