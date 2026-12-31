import { describe } from "vitest";
import { torchMarshal } from "./torch-marshal.ts";
import { proveAllyCombatStats } from "../../../testing/ally-combat-stats.ts";
import { proveAttackReserve } from "../../../testing/attack-reserve.ts";

/** @covers izgiu216l2-a1 */
describe("Torch Marshal Class Bonus", () => {
  for (const classBonus of [false, true])
    proveAllyCombatStats({
      card: torchMarshal,
      classBonus,
      power: 3 + Number(classBonus),
      life: 3,
      attackReserveCost: 2,
    });
});

/** @covers izgiu216l2-a2 */
proveAttackReserve(torchMarshal, { cost: 2, power: 3 });
