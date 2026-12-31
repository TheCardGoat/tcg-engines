import { describe, expect, it } from "vitest";

import { suggestedActions } from "../../../../engine/src/index.ts";

import {
  unitId,
  runes,
  settle,
  play,
  choose,
  swapFixture,
  swap,
} from "../testing/movement-equipment.ts";

describe("Azir, Ascendant", () => {
  it.each([0, 1])(
    "exchanges locations before deciding whether to attach the preselected Equipment (option %s)",
    (option) => {
      const { game, unit, azir, gear } = swapFixture();
      swap(game, azir, unit, gear);
      settle(game);
      expect(game.state.cards[azir]).toMatchObject({
        location: "battlefield:0",
        ready: false,
        movesThisTurn: 1,
      });
      expect(game.state.cards[unit]).toMatchObject({
        location: "p1:base",
        ready: true,
        movesThisTurn: 1,
      });
      expect(game.state.cards[gear]).toMatchObject({
        location: "p1:base",
        attachedTo: { id: unit },
      });
      choose(game, option);
      expect(game.state.cards[gear]).toMatchObject({
        location: option === 0 ? "battlefield:0" : "p1:base",
        attachedTo: { id: option === 0 ? azir : unit },
      });
      expect(game.state.events.filter((e) => e.type === "equipped")).toHaveLength(1);
      game.power("p1", runes.calm);
      expect(
        game.attempt("p1", {
          type: "activate",
          card: azir,
          ability: 0,
          targets: [[option === 0 ? azir : unit], [gear]],
        }),
      ).toMatchObject({ ok: false, state: game.state });
    },
  );
  it("requires a friendly unit and a target among that unit's attached Equipment before paying", () => {
    const { game, unit, azir, gear, otherGear } = swapFixture();
    game.power("p1", runes.calm);
    for (const targets of [
      [[unit], []],
      [[unit], [otherGear]],
      [[game.id("p1", "ogn-044-298")], [gear]],
      [[game.id("p2", unitId)], [gear]],
    ])
      expect(
        game.attempt("p1", { type: "activate", card: azir, ability: 0, targets }),
      ).toMatchObject({ ok: false, state: game.state });
    const action = { type: "activate" as const, card: azir, ability: 0, targets: [[unit], [gear]] };
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    settle(game);
    choose(game, 1);
    expect(game.state.players.p1.power.calm).toBe(0);
  });
  it("detaching its targeted Equipment in response prevents transfer but not the exchange", () => {
    const { game, unit, azir, gear } = swapFixture();
    swap(game, azir, unit, gear);
    play(game, "sfd-011-221", [[unit], [gear]]);
    choose(game, 1);
    expect(game.state.cards[azir].location).toBe("battlefield:0");
    expect(game.state.cards[unit].location).toBe("p1:base");
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
    expect(game.state.prompt).toBeUndefined();
  });
  it("returning the chosen unit breaks the exchange and the linked Equipment target", () => {
    const { game, unit, azir, gear } = swapFixture();
    swap(game, azir, unit, gear);
    play(game, "ogn-104-298", [[unit]]);
    expect(game.state.cards[unit].zone).toBe("hand");
    expect(game.state.cards[azir].location).toBe("p1:base");
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
    expect(game.state.prompt).toBeUndefined();
  });
  it("the once-per-turn limit resets after the turn changes", () => {
    const { game, unit, azir, gear } = swapFixture();
    swap(game, azir, unit, gear);
    settle(game);
    choose(game, 1);
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    swap(game, azir, unit, gear);
    settle(game);
    choose(game, 1);
    expect(game.state.cards[azir].location).toBe("p1:base");
    expect(game.state.cards[unit].location).toBe("battlefield:0");
  });
});
