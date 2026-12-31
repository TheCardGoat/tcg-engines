import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { powercell } from "../tokens/powercell.ts";
import { cellGenerator } from "./cell-generator.ts";
import { it, expect } from "vitest";

/** @covers zihslnhzj4-a2 */
for (const matching of [false, true])
  it(`summons two rested Powercells on the first Foster with class, matching=${matching}`, () => {
    const { p, q, game, object } = cardScenario(cellGenerator, {
      firstPlayer: "playerTwo",
      matching,
      definitions: [powercell],
      zones: { field: [cellGenerator], "main-deck": copies(6) },
      opponent: { "main-deck": copies(6) },
    });
    for (const rested of [true, false]) {
      advanceToPhase(game, p.id, "recollection", game.state.turn.number);
      passEffectsStack(game);
      expect(object(p.card(cellGenerator)).states.has("fostered")).toBe(true);
      const cells = p.cards(powercell, { zone: "field" });
      expect(cells).toHaveLength(matching ? 2 : 0);
      expect(q.cards(powercell, { zone: "field" })).toHaveLength(0);
      for (const cell of cells) expect(object(cell).states.has("rested")).toBe(rested);
    }
  });
