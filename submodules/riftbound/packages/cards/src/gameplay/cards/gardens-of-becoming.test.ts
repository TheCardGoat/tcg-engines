import { describe, expect, it } from "vitest";

import { activatedAbilities } from "../../../../engine/src/index.ts";

import {
  gardens,
  voidreaver,
  small,
  unit,
  retreat,
  setup,
  settle,
  cast,
} from "../testing/xp-abilities.ts";

describe("Gardens of Becoming", () => {
  it("grants its exhaust ability to units here, excluding base units and legends", () => {
    const game = setup(
      {
        legend: voidreaver,
        board: [{ cardId: small, location: "battlefield:0" }, { cardId: unit }],
      },
      {},
      gardens,
    );
    const id = game.id("p1", small),
      option = activatedAbilities(game.state, game.state.cards[id]).find(
        (o) => o.id === "battlefield:battlefield:0:0",
      );
    expect(option).toBeDefined();
    expect(activatedAbilities(game.state, game.state.cards[game.id("p1", unit, "board")])).toEqual(
      [],
    );
    expect(
      activatedAbilities(game.state, game.state.cards[game.id("p1", voidreaver)]).some((o) =>
        String(o.id).startsWith("battlefield:"),
      ),
    ).toBe(false);
    game.playerOne.activate(id, option!.id);
    expect(game.state.cards[id].ready).toBe(false);
    expect(game.state.players.p1.xp).toBe(0);
    settle(game);
    expect(game.state.players.p1.xp).toBe(1);
    game.playerOne.expectFailure({ type: "activate", card: id, ability: option!.id });
  });
  it("removes the granted ability as soon as a unit moves away", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: small, location: "battlefield:0" }] },
      {},
      gardens,
    );
    const id = game.id("p1", small);
    cast(game, retreat, [[id]]);
    cast(game, small);
    expect(activatedAbilities(game.state, game.state.cards[id])).toEqual([]);
    game.playerOne.expectFailure({
      type: "activate",
      card: id,
      ability: "battlefield:battlefield:0:0",
    });
  });
  it("lets the opponent use the same grant on their own turn", () => {
    const game = setup({}, { board: [{ cardId: small, location: "battlefield:0" }] }, gardens);
    game.playerOne.endTurn();
    settle(game);
    const id = game.id("p2", small);
    game.playerTwo.activate(id, "battlefield:battlefield:0:0");
    settle(game);
    expect(game.state.players.p2.xp).toBe(1);
    expect(game.state.players.p1.xp ?? 0).toBe(0);
  });
  it("resolves a finalized grant after its unit leaves", () => {
    const game = setup(
      { hand: [retreat], board: [{ cardId: small, location: "battlefield:0" }] },
      {},
      gardens,
    );
    const id = game.id("p1", small);
    game.playerOne.activate(id, "battlefield:battlefield:0:0");
    cast(game, retreat, [[id]]);
    expect(game.state.cards[id].zone).toBe("hand");
    expect(game.state.players.p1.xp).toBe(1);
  });
});
