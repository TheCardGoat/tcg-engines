import { describe, it } from "vite-plus/test";
import { expectBreachAbility } from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { tGundamAerialRebuild036 } from "./036-gundam-aerial-rebuild.ts";

/** @behavioral-proof complete */
describe("Gundam Aerial Rebuild (T-036)", () => {
  it("<Breach> deals 3 damage to a Base after destroying an enemy Unit", () => {
    expectBreachAbility(tGundamAerialRebuild036, 3);
  });
});
