import { describe } from "vitest";
import { martialGuard } from "./martial-guard.ts";
import { proveTargetNextPrevention } from "../../../testing/target-next-prevention.ts";
import { proveLevelFloatingMemory } from "../../../testing/level-floating-memory.ts";

/** @covers nsdwmxz1vd-a1 */
describe("martial-guard — next damage", () => {
  proveTargetNextPrevention({ card: martialGuard, cost: 2, capacity: 2 });
});

/** @covers nsdwmxz1vd-a2 */
for (const matching of [true, false]) proveLevelFloatingMemory(martialGuard, 2, matching);
