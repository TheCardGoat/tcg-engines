import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { hydroguardRetainer } from "../../AMB/allies/hydroguard-retainer.ts";
import { describe, it, expect } from "vitest";
import { fortifiedManaShield } from "./fortified-mana-shield.ts";
import { proveTargetNextPrevention } from "../../../testing/target-next-prevention.ts";

/** @covers 5lh23qu7d6-a2 */
describe("fortified-mana-shield — next damage", () => {
  proveTargetNextPrevention({ card: fortifiedManaShield, cost: 2, capacity: 4, noncombat: true });
});

/** @covers 5lh23qu7d6-a1 */
for (const matching of [false, true])
  for (const taunt of [true, false])
    it(`checks the activation target for taunt, class=${matching}, taunt=${taunt}`, () => {
      const { game, p, activateFor } = cardScenario(fortifiedManaShield, {
        matching,
        reserve: 3,
        zones: { hand: [fortifiedManaShield], field: [hydroguardRetainer, giantTortoise] },
      });
      const target = p.card(taunt ? hydroguardRetainer : giantTortoise);
      activateFor(fortifiedManaShield, taunt && matching ? 0 : 2, {
        targets: { "target-1": [target.objectId] },
      });
      passEffectsStack(game);
      expect(game.state.stack).toHaveLength(0);
    });
