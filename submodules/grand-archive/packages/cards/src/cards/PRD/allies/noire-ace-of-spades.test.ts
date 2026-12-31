import { suitedTotals, playSuitedAce } from "../../../testing/cardistry-scenario.ts";
import { describe, it, expect } from "vitest";
import { noireAceOfSpades } from "./noire-ace-of-spades.ts";
import { twoOfHearts } from "../../DTR/allies/two-of-hearts.ts";
import { proveSupportedStealth } from "../../../testing/supported-stealth.ts";

/** @covers wbjc9t8ycp-a1 */
describe("noireAceOfSpades — supported Stealth", () => {
  proveSupportedStealth(noireAceOfSpades, twoOfHearts, false);
});

/** @covers wbjc9t8ycp-a2 */
for (const { total, count, field } of suitedTotals)
  it(`gives itself the buff counters for the exact Suited total, total=${total}`, () => {
    const { game, p, object, source } = playSuitedAce(noireAceOfSpades, field);
    expect(game.state.decision).toBeNull();
    expect(object(source).counters.buff ?? 0).toBe(count);
    for (const other of p.zone("field").filter((c) => c.objectId !== source.objectId))
      expect(object(other).counters.buff ?? 0).toBe(0);
  });
