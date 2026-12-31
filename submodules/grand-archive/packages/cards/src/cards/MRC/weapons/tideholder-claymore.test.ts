import { describe } from "vitest";
import { tideholderClaymore } from "./tideholder-claymore.ts";
import { proveClassBonusMaterializationDiscount } from "../../../testing/class-bonus-materialization-discount.ts";
import { proveAttackReserve } from "../../../testing/attack-reserve.ts";

/** @covers 5iqigcom2r-a1 */
describe("tideholderClaymore — Class Bonus materialization discount", () => {
  proveClassBonusMaterializationDiscount(tideholderClaymore, false);
});

/** @covers 5iqigcom2r-a2 */
for (const water of [0, 1, 7, 9, 10, 12])
  proveAttackReserve(tideholderClaymore, {
    cost: Math.max(0, 10 - water),
    power: 5,
    durability: 3,
    water,
  });
