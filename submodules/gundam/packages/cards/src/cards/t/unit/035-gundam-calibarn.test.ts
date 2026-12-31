import { describe, it } from "vite-plus/test";
import { expectHighManeuverAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { tGundamCalibarn035 } from "./035-gundam-calibarn.ts";

/** @behavioral-proof complete */
describe("Gundam Calibarn (T-035)", () => {
  it("<HighManeuver> bypasses an active enemy Blocker", () => {
    expectHighManeuverAbility(tGundamCalibarn035);
  });
});
