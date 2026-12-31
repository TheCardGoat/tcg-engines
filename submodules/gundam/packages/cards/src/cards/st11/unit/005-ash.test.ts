import { describe, it } from "vite-plus/test";
import {
  describeKeywordDeployment,
  expectRepairAbility,
} from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st11Ash005 } from "./005-ash.ts";

/** @behavioral-proof complete */
describe("Ash (ST11-005)", () => {
  describePlayLimits(st11Ash005, 5, 4);
  describeKeywordDeployment(st11Ash005, 5, 4, 4, 4, [{ trait: "zaft" }]);
  it("<Repair> removes 2 damage only at the end of the friendly turn", () => {
    expectRepairAbility(st11Ash005, 2);
  });
});
