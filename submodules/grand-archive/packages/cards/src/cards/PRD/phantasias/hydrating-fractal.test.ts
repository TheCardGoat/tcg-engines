import { describe } from "vitest";
import { hydratingFractal } from "./hydrating-fractal.ts";
import { proveLevelUpRecovery } from "../../../testing/level-up-recovery.ts";
/** @covers LAfJuHgUbm-a1 */
describe("Hydrating Fractal — level-up recovery", () =>
  proveLevelUpRecovery(hydratingFractal, 1, "LAfJuHgUbm-a1"));
