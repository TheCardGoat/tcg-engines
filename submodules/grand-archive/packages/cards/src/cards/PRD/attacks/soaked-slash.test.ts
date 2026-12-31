import { describe } from "vitest";
import { proveDelugeStats } from "../../../testing/deluge-stats.ts";
import { soakedSlash } from "./soaked-slash.ts";
/** @covers 6XDoCxQuoH-a1 */
describe("soakedSlash — Deluge", () => {
  proveDelugeStats(soakedSlash, 2, 2, 0);
});

import { proveAttackTargetPlayerMill } from "../../../testing/attack-target-player-mill.ts";
/** @covers 6XDoCxQuoH-a2 */
describe("Soaked Slash — attack mill", () =>
  proveAttackTargetPlayerMill(soakedSlash, "6XDoCxQuoH-a2", true));
