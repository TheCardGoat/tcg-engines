import { describe, it } from "vite-plus/test";
import {
  describeKeywordDeployment,
  expectSupportAbility,
} from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06DraC061 } from "./061-dra-c.ts";

/** @behavioral-proof complete */
describe("Dra-C (GD06-061)", () => {
  describePlayLimits(gd06DraC061, 1, 1);
  describeKeywordDeployment(gd06DraC061, 1, 1, 1, 1, []);
  it("<Support 1> rests this Unit and gives another friendly Unit AP+1", () => {
    expectSupportAbility(gd06DraC061, 1);
  });
});
