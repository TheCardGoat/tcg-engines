import { describe, expect, it } from "vitest";

import { activatedAbilities, suggestedActions } from "../../../../engine/src/index.ts";

import {
  fluft,
  unit,
  blade,
  legend,
  setup,
  settle,
  forgeAction,
} from "../testing/forge-battlefields.ts";

describe("attaches without an", () => {
  it("attaches without an Equip payment and preserves the legend's native ability", () => {
    const game = setup(fluft, {
      legend,
      board: [{ cardId: unit, location: "battlefield:0" }, { cardId: blade }],
    });
    const action = forgeAction(game);
    expect(
      activatedAbilities(game.state, game.state.cards[action.card]).some((a) => a.id === 0),
    ).toBe(true);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(game.state.cards[action.card].ready).toBe(false);
    expect(game.state.cards[action.targets[0][0]].attachedTo).toBeUndefined();
    settle(game);
    expect(game.state.cards[action.targets[0][0]].attachedTo?.id).toBe(action.targets[1][0]);
    expect(game.state.players.p1.power).toEqual({});
    expect(game.state.events.some((e) => e.type === "equipped")).toBe(false);
    game.playerOne.expectFailure(action);
  });
});
