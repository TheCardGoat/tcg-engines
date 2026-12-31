import { curseScenario } from "../../../testing/curse-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { accursedStrength } from "./accursed-strength.ts";
import { proveChampionActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";

/** @covers j3fkza233s-a1 */
describe("accursedStrength — named champion discount", () => {
  proveChampionActivationDiscount({ card: accursedStrength, discount: 1, lineageName: "Diana" });
});

/** @covers j3fkza233s-a2 */
for (const friendly of [0, 1, 2])
  for (const extra of [0, 1, 4])
    it(`uses combined hand and memory after payment and floors the draw at zero, curses=${friendly}, extra=${extra}`, () => {
      const { game, p, pay } = curseScenario(accursedStrength, {
        friendly,
        name: "Diana",
        reserve: 1 + extra,
        zones: { hand: [accursedStrength], "main-deck": copies(6) },
      });
      p.activate(accursedStrength, { reservePayment: pay(1) });
      const influence = p.zone("hand").length + p.zone("memory").length;
      expect(influence).toBe(1 + extra + 2 * friendly);
      passEffectsStack(game);
      const drawn = Math.max(0, 3 + friendly - influence);
      expect(p.zone("main-deck")).toHaveLength(6 - drawn);
      expect(p.zone("hand")).toHaveLength(extra + drawn);
      expect(game.state.decision).toBeNull();
    });
