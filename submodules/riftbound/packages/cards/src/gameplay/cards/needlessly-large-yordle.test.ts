import { expectTankAssignment, expectCombatMightKeyword } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { keyword } from "../../../../engine/src/index.ts";
import type { Location } from "../../../../engine/src/index.ts";
import { yordle, unit, runes, setup, nextTurn } from "../testing/spiritforged-scoring.ts";

describe("Needlessly Large Yordle", () => {
  it("requires combat damage first", () => expectTankAssignment("sfd-055-221"));
  it("gains Shield while defending", () => expectCombatMightKeyword("sfd-055-221", "shield", 5));
  it.each([0, 1, 2])("reduces Energy and Calm Power for %i hold points", (count) => {
    const game = setup({
      hand: [yordle],
      board: Array.from({ length: count }, (_, i) => ({
        cardId: unit,
        location: `battlefield:${i}` as Location,
      })),
    });
    nextTurn(game);
    nextTurn(game);
    expect(game.state.players.p1.holdPointsThisTurn).toBe(count);
    const id = game.id("p1", yordle);
    game.energy("p1", 10 - 2 * count);
    game.power("p1", runes.calm, 2 - count);
    game.playerOne.expectFailure({ type: "play", card: id });
    game.power("p1", runes.calm);
    game.playerOne.play(id);
    expect(game.state.players.p1.energy).toBe(0);
    expect(keyword(game.state, game.state.cards[id], "tank")).toBe(1);
    expect(keyword(game.state, game.state.cards[id], "shield")).toBe(5);
  });
});
