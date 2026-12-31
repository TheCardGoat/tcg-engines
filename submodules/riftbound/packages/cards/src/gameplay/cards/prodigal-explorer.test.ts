import { describe, expect, it } from "vitest";

import { suggestedActions, projectGame } from "../../../../engine/src/index.ts";

import {
  explorer,
  mech,
  setup,
  settle,
  cast,
  count,
  drawCount,
} from "../testing/targeting-events.ts";

describe("two targets of one", () => {
  it("two targets of one spell unlock the legend before that spell resolves", () => {
    const game = setup(
      { legend: explorer, hand: ["ogn-029-298"] },
      { board: [{ cardId: mech }, { cardId: mech }] },
    );
    const enemies = game.ids("p2", mech),
      legend = game.id("p1", explorer);
    game.playerOne.expectFailure({ type: "activate", card: legend, ability: 0 });
    cast(
      game,
      "ogn-029-298",
      enemies.map((id) => [id]),
    );
    expect(count(game)).toBe(2);
    expect(projectGame(game.state, "p2").players.p1.enemyTargetsThisTurn).toBe(2);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "activate", card: legend, ability: 0 }),
    );
    game.playerOne.activate(legend, 0);
    expect(drawCount(game)).toBe(0);
    game.pass();
    game.pass();
    expect(drawCount(game)).toBe(1);
    expect(enemies.map((id) => game.state.cards[id].damage)).toEqual([0, 0]);
    settle(game);
    game.playerOne.expectFailure({ type: "activate", card: legend, ability: 0 });
  });
});
