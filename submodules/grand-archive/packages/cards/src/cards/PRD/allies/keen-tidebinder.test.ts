import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { foundPower } from "../../RDO/actions/found-power.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { keenTidebinder } from "./keen-tidebinder.ts";

/** @covers ZmBQAOb9gj-a2 */
describe("Keen Tidebinder — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: keenTidebinder });
});

/** @covers ZmBQAOb9gj-a1 */
for (const matching of [true, false])
  it(`gains power on the first Empower of each turn, class=${matching}`, () => {
    const { p, q, game, stat, pay } = cardScenario(keenTidebinder, {
      matching,
      reserve: 4,
      zones: { field: [keenTidebinder], hand: copies(4, foundPower), "main-deck": copies(6) },
      opponent: { "main-deck": copies(4) },
    });
    const ally = p.card(keenTidebinder);
    for (const turn of [1, 2]) {
      if (turn === 2) advanceToMain(game, p.id);
      for (const n of [1, 2]) {
        p.activate(p.cards(foundPower, { zone: "hand" })[0]!, { reservePayment: pay(1) });
        passEffectsStack(game);
        expect(game.state.players[p.id]!.states.empower).toBe(3 * n);
        expect(stat(ally, "power")).toBe(matching ? 3 : 1);
      }
      advanceToMain(game, q.id);
      expect(stat(ally, "power")).toBe(1);
    }
  });
