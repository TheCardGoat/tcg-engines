import { describe, expect, it } from "vitest";

import { suggestedActions } from "../../../../engine/src/index.ts";

import { runner, discipline, setup, fund } from "../testing/untargetability.ts";

describe("rejects enemy spells", () => {
  it("rejects enemy spells atomically and omits them from suggested plays", () => {
    const game = setup({ hand: [discipline] }, { board: [{ cardId: runner }] });
    fund(game, discipline);
    const id = game.id("p2", runner),
      spell = game.id("p1", discipline);
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[id]] });
    expect(game.state).toEqual(before);
    expect(
      [...suggestedActions(game.state, "p1")].filter((a) => a.type === "play" && a.card === spell),
    ).toEqual([]);
  });
});
