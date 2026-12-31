import { describe } from "vitest";
import { lustersShroud } from "./lusters-shroud.ts";
import { proveTargetNextPrevention } from "../../../testing/target-next-prevention.ts";
import { proveSheenEphemerate } from "../../../testing/sheen-ephemerate.ts";

/** @covers tizLamFGPS-a1 */
describe("lusters-shroud — next damage", () => {
  proveTargetNextPrevention({ card: lustersShroud, cost: 1, capacity: 3 });
});

/** @covers tizLamFGPS-a2 */
proveSheenEphemerate(lustersShroud, 6, 3, false);
