import { describe, expect, it } from "vitest";

import {
  ezreal,
  unit,
  big,
  retreat,
  discipline,
  runes,
  setup,
  settle,
  cast,
  attack,
  choose,
  damage,
  strength,
} from "../testing/spiritforged-combat.ts";

describe("Ezreal, Dashing", () => {
  it.each(["p1", "p2"] as const)(
    "deals Might damage on %s's designation but contributes zero combat damage",
    (player) => {
      const game = setup(
        { board: [{ cardId: player === "p1" ? ezreal : big }] },
        { board: [{ cardId: player === "p2" ? ezreal : big, location: "battlefield:0" }] },
      );
      const id = game.id(player, ezreal),
        enemy = game.id(player === "p1" ? "p2" : "p1", big);
      attack(game, [game.id("p1", player === "p1" ? ezreal : big)]);
      choose(game, enemy, player);
      settle(game);
      expect(game.state.cards[enemy].damage).toBe(3);
      expect(strength(game, id)).toBe(3);
      game.pass();
      game.pass();
      if (player === "p2") {
        const prompt = game.state.prompt;
        if (prompt?.type !== "damage") throw new Error("Expected damage");
        game.playerOne.assignDamage(prompt.targets);
      }
      expect(game.state.prompt).toMatchObject({ type: "damage", player, amount: 0 });
      damage(game);
    },
  );
  it("sums only damage-capable units, retaining Ezreal's Might for effect damage", () => {
    const game = setup(
      { board: [{ cardId: ezreal, buff: 1 }, { cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p1", ezreal),
      enemy = game.id("p2", big);
    attack(game, [id, game.id("p1", unit, "board")]);
    choose(game, enemy);
    settle(game);
    expect(game.state.cards[enemy].damage).toBe(4);
    game.pass();
    game.pass();
    expect(game.state.prompt).toMatchObject({ type: "damage", player: "p1", amount: 4 });
  });
  it("uses its Might after reactions resolve", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: ezreal }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p1", ezreal),
      enemy = game.id("p2", big);
    attack(game, [id]);
    choose(game, enemy);
    cast(game, discipline, [[id]]);
    expect(game.state.cards[enemy].damage).toBe(5);
  });
  it("cannot use departed-source Might", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: ezreal }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p1", ezreal),
      enemy = game.id("p2", big);
    attack(game, [id]);
    choose(game, enemy);
    cast(game, retreat, [[id]]);
    expect(game.state.cards[enemy].damage).toBe(0);
  });
  it("pays Mind to move to base at Action timing, without an exhaust cost", () => {
    const game = setup(
      { board: [{ cardId: ezreal }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const id = game.id("p1", ezreal);
    attack(game, [id]);
    choose(game, game.id("p2", big));
    game.power("p1", runes.mind);
    const action = { type: "activate" as const, card: id, ability: 0 };
    game.playerOne.expectFailure(action);
    settle(game);
    if (game.state.priority !== "p1") game.pass();
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[id]).toMatchObject({ location: "p1:base", ready: false });
    expect(game.state.players.p1.power.mind).toBe(0);
  });
});
