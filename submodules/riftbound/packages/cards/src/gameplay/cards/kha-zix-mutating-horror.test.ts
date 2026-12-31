import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import {
  khazix,
  small,
  unit,
  retreat,
  inferna,
  setup,
  fund,
  priority,
  settle,
  attack,
  cast,
} from "../testing/ambush-costs-combat.ts";

describe("Kha'Zix, Mutating Horror", () => {
  it("triggers while attacking a lone enemy even with another friendly attacker", () => {
    const game = setup(
      { board: [{ cardId: khazix }, { cardId: small }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", khazix);
    attack(game, [id, game.id("p1", small)]);
    settle(game);
    expect(game.state.players.p1.xp).toBe(2);
    expect(might(game.state, game.state.cards[id])).toBe(6);
  });
  it("triggers while defending against one attacker", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: khazix, location: "battlefield:0" }] },
    );
    attack(game, [game.id("p1", unit, "board")]);
    settle(game);
    expect(game.state.players.p2.xp).toBe(2);
    const id = game.id("p2", khazix);
    expect(might(game.state, game.state.cards[id])).toBe(6);
  });
  it.each([0, 2])("does not trigger against %i enemies", (count) => {
    const game = setup(
      { board: [{ cardId: khazix }] },
      {
        board: Array.from({ length: count }, () => ({
          cardId: unit,
          location: "battlefield:0" as const,
        })),
      },
    );
    const id = game.id("p1", khazix);
    attack(game, [id]);
    settle(game);
    expect(game.state.players.p1.xp ?? 0).toBe(0);
    expect(might(game.state, game.state.cards[id])).toBe(4);
  });
  it("does not recheck the trigger condition after a second enemy Ambushes in response", () => {
    const game = setup(
      { board: [{ cardId: khazix }] },
      { hand: [inferna], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", khazix);
    attack(game, [id]);
    expect(game.state.chain.length).toBeGreaterThan(0);
    priority(game, "p2");
    fund(game, inferna, "p2");
    game.playerTwo.play(game.id("p2", inferna), { location: "battlefield:0" });
    settle(game);
    expect(game.state.players.p1.xp).toBe(2);
    expect(might(game.state, game.state.cards[id])).toBe(6);
  });
  it("still gains XP when its source leaves before resolution", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: khazix }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", khazix);
    attack(game, [id]);
    cast(game, retreat, [[id]]);
    settle(game);
    expect(game.state.cards[id].zone).toBe("hand");
    expect(game.state.players.p1.xp).toBe(2);
  });
  it("triggers when Ambushing in and gaining Attacker for the first time", () => {
    const game = setup(
      { hand: [khazix], board: [{ cardId: small }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    fund(game, khazix);
    attack(game, [game.id("p1", small)]);
    priority(game, "p1");
    game.playerOne.play(game.id("p1", khazix), { location: "battlefield:0" });
    settle(game);
    expect(game.state.players.p1.xp).toBe(2);
    const id = game.id("p1", khazix);
    expect(might(game.state, game.state.cards[id])).toBe(6);
  });
});
