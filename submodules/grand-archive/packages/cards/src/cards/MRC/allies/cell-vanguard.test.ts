import { describe } from "vitest";

import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { cellVanguard } from "./cell-vanguard.ts";

/** @covers 3qiwqjt0oo-a2 */
describe("Cell Vanguard — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: cellVanguard });
});

import { proveSummonOnEnter } from "../../../testing/summon-on-enter.ts";
import { powercell } from "../tokens/powercell.ts";
/** @covers 3qiwqjt0oo-a1 */
describe("Cell Vanguard — rested Powercell entry", () =>
  proveSummonOnEnter({
    card: cellVanguard,
    token: powercell,
    cost: 2,
    count: 1,
    abilityId: "3qiwqjt0oo-a1",
    rested: true,
    classBonus: true,
  }));
