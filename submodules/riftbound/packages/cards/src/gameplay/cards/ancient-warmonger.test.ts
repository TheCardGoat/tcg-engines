import { describe, expect, it } from "vitest";

import {
  warmonger,
  unit,
  big,
  small,
  blade,
  runes,
  setup,
  settle,
  fund,
  cast,
  move,
  assault,
  strength,
} from "../testing/spiritforged-assault.ts";

describe("Ancient Warmonger", () => {
  it("counts only enemy units here and updates immediately after a defender leaves", () => {
    const game = setup(
      { board: [{ cardId: warmonger }] },
      {
        hand: ["ogn-104-298"],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
          { cardId: big, location: "battlefield:1" },
          { cardId: blade },
        ],
      },
    );
    const id = game.id("p1", warmonger),
      defender = game.id("p2", small);
    expect(assault(game, id)).toBe(0);
    expect(strength(game, id)).toBe(4);
    move(game, id);
    expect(assault(game, id)).toBe(2);
    expect(strength(game, id)).toBe(6);
    cast(game, "ogn-104-298", [[defender]], "p2");
    expect(assault(game, id)).toBe(1);
    expect(strength(game, id)).toBe(5);
  });
  it("performs lethal cleanup when losing enemy-count Assault lowers Might to marked damage", () => {
    const game = setup(
      { board: [{ cardId: warmonger }] },
      {
        hand: ["ogn-024-298", "ogn-104-298", "ogn-104-298"],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      },
    );
    const id = game.id("p1", warmonger);
    move(game, id);
    cast(game, "ogn-024-298", [[id]], "p2");
    expect(game.state.cards[id]).toMatchObject({ zone: "board", damage: 4 });
    cast(game, "ogn-104-298", [[game.id("p2", small, "board")]], "p2");
    expect(game.state.cards[id].zone).toBe("board");
    expect(strength(game, id)).toBe(5);
    cast(game, "ogn-104-298", [[game.id("p2", unit, "board")]], "p2");
    expect(game.state.cards[id].zone).toBe("trash");
  });
  it("has Assault while defending, but it does not increase defending Might", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: warmonger, location: "battlefield:0" }] },
    );
    const id = game.id("p2", warmonger);
    move(game, game.id("p1", unit));
    expect(assault(game, id)).toBe(1);
    expect(strength(game, id)).toBe(4);
  });
  it("adds spell-granted Assault to the live enemy count and loses it at end of turn", () => {
    const game = setup({ hand: ["ogn-004-298"], board: [{ cardId: warmonger }] });
    const id = game.id("p1", warmonger);
    cast(game, "ogn-004-298", [[id]]);
    expect(assault(game, id)).toBe(3);
    expect(strength(game, id)).toBe(4);
    game.playerOne.endTurn();
    settle(game);
    expect(assault(game, id)).toBe(0);
  });
  it.each([false, true])("uses normal Accelerate costs (%s)", (accelerate) => {
    const game = setup({ hand: [warmonger] });
    const id = game.id("p1", warmonger, "hand");
    fund(game, warmonger);
    if (accelerate) {
      game.energy("p1", 1);
      game.power("p1", runes.chaos);
    }
    game.playerOne.play(id, { accelerate });
    expect(game.state.cards[id].ready).toBe(accelerate);
    expect(game.state.players.p1.energy).toBe(0);
  });
});
