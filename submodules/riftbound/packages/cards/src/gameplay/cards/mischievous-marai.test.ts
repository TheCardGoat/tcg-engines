import { describe, expect, it } from "vitest";

import {
  unit,
  big,
  id,
  runes,
  setup,
  end,
  play,
  choose,
} from "../testing/unleashed-combat-utility.ts";

describe("Mischievous Marai", () => {
  it("Mischievous Marai has no damage trigger when played at base", () => {
    const game = setup({ hand: [id(3)] }, { board: [{ cardId: unit, location: "battlefield:0" }] });
    play(game, id(3));
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.cards[game.id("p2", unit, "board")].damage).toBe(0);
  });
  it("Mischievous Marai played from facedown targets an enemy here", () => {
    const game = setup(
      { hand: [id(3)], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: big }] },
    );
    const marai = game.id("p1", id(3)),
      enemy = game.id("p2", big);
    game.power("p1", runes.body);
    game.playerOne.hide(marai, "battlefield:0");
    end(game);
    game.playerTwo.move([enemy], "battlefield:0");
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.play(marai);
    choose(game, [[enemy]]);
    expect(game.state.cards[enemy].damage).toBe(2);
  });
});
