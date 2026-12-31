import { describe, expect, it } from "vitest";

import { might, suggestedActions } from "../../../../engine/src/index.ts";

import {
  strike,
  blade,
  unitId,
  small,
  big,
  settle,
  fund,
  cast,
  equip,
  setup,
  startStrike,
} from "../testing/spiritforged-spells.ts";

describe("Strike Down", () => {
  it("deals damage from the equipped unit using current Might before detaching its chosen Equipment", () => {
    const game = setup([strike]);
    const { unit, gear, enemy } = startStrike(game);
    settle(game);
    expect(game.state.cards[enemy].damage).toBe(6);
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "damage", card: enemy, amount: 6, source: unit }),
    );
    expect(game.state.cards[gear]).toMatchObject({ location: "p1:base", attachedTo: undefined });
    expect(might(game.state, game.state.cards[unit])).toBe(4);
    expect(game.state.cards[unit].location).toBe("battlefield:0");
  });
  it("rejects an unequipped unit or Equipment attached to a different unit atomically", () => {
    const game = setup([strike]),
      unit = game.id("p1", unitId),
      gear = game.id("p1", blade),
      other = game.id("p1", small),
      enemy = game.id("p2", big);
    fund(game, strike);
    const action = {
      type: "play" as const,
      card: game.id("p1", strike),
      targets: [[unit], [enemy], [gear]],
    };
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    equip(game, gear, other);
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    equip(game, game.id("p1", "sfd-161-221"), unit);
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    action.targets[2] = [game.id("p1", "sfd-161-221")];
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
  });
  it("losing the last Equipment in response invalidates the Might reference and prevents damage", () => {
    const game = setup([strike, "sfd-011-221"]),
      { unit, gear, enemy } = startStrike(game);
    cast(game, "sfd-011-221", [[unit], [gear]]);
    game.playerOne.chooseOption(1);
    settle(game);
    expect(game.state.cards[enemy].damage).toBe(0);
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
  });
  it("a different remaining Equipment keeps the damage valid when the chosen one is detached", () => {
    const game = setup([strike, "sfd-011-221"]),
      unit = game.id("p1", unitId),
      remaining = game.id("p1", "sfd-161-221");
    equip(game, remaining, unit);
    const { gear, enemy } = startStrike(game);
    cast(game, "sfd-011-221", [[unit], [gear]]);
    game.playerOne.chooseOption(1);
    settle(game);
    expect(game.state.cards[enemy].damage).toBe(7);
    expect(game.state.cards[remaining].attachedTo?.id).toBe(unit);
  });
  it("responding with a Might increase changes the damage and credits a unit kill", () => {
    const game = setup([strike, "sfd-034-221"]),
      { unit, enemy } = startStrike(game);
    cast(game, "sfd-034-221", [[unit]]);
    expect(game.state.cards[enemy].zone).toBe("trash");
    expect(game.state.events).toContainEqual(
      expect.objectContaining({
        type: "killed",
        card: enemy,
        actor: "p1",
        source: unit,
        spell: false,
      }),
    );
  });
  it("still detaches Equipment when only the enemy target leaves in response", () => {
    const game = setup([strike]),
      { gear, enemy } = startStrike(game);
    cast(game, "ogn-104-298", [[enemy]], "p2");
    expect(game.state.cards[enemy].zone).toBe("hand");
    expect(game.state.cards[gear].attachedTo).toBeUndefined();
    expect(game.state.cards[gear].location).toBe("p1:base");
  });
});
