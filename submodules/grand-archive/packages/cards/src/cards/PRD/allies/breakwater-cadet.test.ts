import { describe } from "vitest";
import { breakwaterCadet } from "./breakwater-cadet.ts";
import { proveAttackTargetPlayerMill } from "../../../testing/attack-target-player-mill.ts";
/** @covers 5lNjnBTT5h-a1 */
describe("Breakwater Cadet — attack mill", () =>
  proveAttackTargetPlayerMill(breakwaterCadet, "5lNjnBTT5h-a1", false));
