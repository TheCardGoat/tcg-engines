import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { titheProclamation } from "./tithe-proclamation.ts";

/** @covers q8sdbzr5zs-a1 */
describe("Tithe Proclamation — entry draw", () => {
  proveOnEnterDraw({
    card: titheProclamation,
    abilityId: "q8sdbzr5zs-a1",
    cost: { kind: "memory", amount: 1 },
  });
});

/** @covers q8sdbzr5zs-a2 */
for (const starter of ["playerOne", "playerTwo"] as const)
  it(`caps draws separately for each player except on their own first turn, starter=${starter}`, () => {
    const draw = entryConditionResponse("both-draw-five", {
      kind: "draw",
      player: "each-player",
      amount: 5,
    });
    const { p, q, game } = cardScenario(titheProclamation, {
      firstPlayer: starter,
      zones: { field: [titheProclamation], hand: copies(2, draw), "main-deck": copies(20) },
      opponent: { hand: [draw], "main-deck": copies(20) },
    });
    const first = starter === "playerOne" ? p : q,
      second = first === p ? q : p;
    for (const active of [first, second]) {
      if (active === second) advanceToMain(game, second.id);
      const other = active === p ? q : p;
      const a = active.zone("main-deck").length,
        b = other.zone("main-deck").length;
      active.activate(active.cards(draw, { zone: "hand" })[0]!);
      passEffectsStack(game);
      expect(a - active.zone("main-deck").length).toBe(5);
      expect(b - other.zone("main-deck").length).toBe(3);
    }
    advanceToMain(game, p.id, game.state.turn.number);
    const before = p.zone("main-deck").length;
    p.activate(p.card(draw, { zone: "hand" }));
    passEffectsStack(game);
    expect(before - p.zone("main-deck").length).toBe(2);
  });
