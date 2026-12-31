import { describe, it } from "vite-plus/test";
import {
  describeKeywordDeployment,
  expectBreachAbility,
} from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st12GundamExia004 } from "./004-gundam-exia.ts";

/** @behavioral-proof complete */
describe("Gundam Exia (ST12-004)", () => {
  describePlayLimits(st12GundamExia004, 4, 3);
  describeKeywordDeployment(st12GundamExia004, 4, 3, 3, 4, [{ name: "Setsuna F. Seiei" }]);
  it("<Breach> deals 3 damage to a Base after destroying an enemy Unit", () => {
    expectBreachAbility(st12GundamExia004, 3);
  });
});
