import { currentDecision, advanceToMain } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { manufactureCell } from "../../MRC/actions/manufacture-cell.ts";
import { cellProduction } from "../../PRD/actions/cell-production.ts";
import { describe, it, expect } from "vitest";
import { greaterBoonOfEnki } from "./greater-boon-of-enki.ts";
import { proveLevelLockedBoon } from "../../../testing/level-locked-boon.ts";

/** @covers fZZqzAXNAc-a1 @covers fZZqzAXNAc-a2 */
describe("Greater Boon of Enki — Level Locked", () => {
  proveLevelLockedBoon({ card: greaterBoonOfEnki, threshold: 2, drawOnGain: 1 });
});

/** @covers fZZqzAXNAc-a3 */
it("copies one token from the first qualifying batch each turn and no other batch", () => {
  const { game, p, q, object, pay, pass, answer, bestow } = pantheon(greaterBoonOfEnki, {
    level: 2,
    reserve: 13,
    definitions: [powercell],
    zones: { hand: [cellProduction, manufactureCell, cellProduction], field: [powercell] },
    second: { field: [powercell] },
  });
  bestow(5);
  const original = p.card(powercell);
  for (const [turn, card, count] of [
    [1, cellProduction, 3],
    [1, manufactureCell, 5],
    [2, cellProduction, 7],
  ] as const) {
    if (turn === 2) advanceToMain(game, p.id, game.state.turn.number);
    p.activate(p.cards(card, { zone: "hand" })[0]!, {
      reservePayment: pay(card === cellProduction ? 3 : 2),
    });
    pass();
    const tokens = p.cards(powercell, { zone: "field" });
    expect(tokens).toHaveLength(count);
    if (card === manufactureCell) {
      expect(currentDecision(game)).toBeUndefined();
      continue;
    }
    expect(currentDecision(game)?.kind).toBe("resolve-effect-choice");
    for (const invalid of [original, q.card(powercell)])
      expect(() => answer([invalid.objectId])).toThrow();
    const latest = tokens.at(-1)!;
    expect(object(latest).states.has("rested")).toBe(true);
    answer([latest.objectId]);
    expect(p.cards(powercell, { zone: "field" })).toHaveLength(count + 1);
    expect(currentDecision(game)).toBeUndefined();
  }
});
