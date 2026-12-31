import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { powercell } from "../tokens/powercell.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { cellConverter } from "./cell-converter.ts";

/** @covers eqhj1trn0y-a2 */
describe("Cell Converter — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: cellConverter });
});

/** @covers eqhj1trn0y-a1 */
it("summons one rested Powercell at each friendly end phase only", () => {
  const { game, p, q, object } = cardScenario(cellConverter, {
    firstPlayer: "playerTwo",
    definitions: [powercell],
    zones: { field: [cellConverter], "main-deck": copies(4) },
    opponent: { "main-deck": copies(4) },
  });
  for (const turn of [1, 2]) {
    advanceToPhase(game, q.id, "end");
    passEffectsStack(game);
    expect(p.cards(powercell)).toHaveLength(turn - 1);
    advanceToPhase(game, p.id, "end");
    expect(p.cards(powercell)).toHaveLength(turn - 1);
    passEffectsStack(game);
    const cells = p.cards(powercell);
    expect(cells).toHaveLength(turn);
    expect(cells.filter((c) => object(c).states.has("rested"))).toHaveLength(1);
    expect(q.cards(powercell)).toHaveLength(0);
  }
});
