import { expectBacklineAssignment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { applyAction, keyword, suggestedActions } from "../../../../engine/src/index.ts";

import { evelynn, unit, setup, settle, hiddenPlay } from "../testing/unleashed-hidden-champions.ts";

describe("pulls an enemy", () => {
  it("pulls an enemy from another location despite Hidden's usual local target restriction", () => {
    const game = setup(
      { hand: [evelynn], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const source = hiddenPlay(game, evelynn),
      enemy = game.id("p2", unit, "board");
    expect(keyword(game.state, game.state.cards[source], "backline")).toBe(1);
    expect(game.state.cards[source].location).toBe("battlefield:0");
    const action = { type: "chooseTargets" as const, targets: [[enemy]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[enemy].location).toBe("battlefield:0");
  });
  it("requires other units to take combat damage first", () =>
    expectBacklineAssignment("unl-141-219"));
});
