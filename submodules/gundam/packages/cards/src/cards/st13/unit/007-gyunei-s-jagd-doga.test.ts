import { describe, it } from "vite-plus/test";
import {
  describeKeywordDeployment,
  expectSupportAbility,
} from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st13GyuneiSJagdDoga007 } from "./007-gyunei-s-jagd-doga.ts";

/** @behavioral-proof complete */
describe("Gyunei's Jagd Doga (ST13-007)", () => {
  describePlayLimits(st13GyuneiSJagdDoga007, 4, 3);
  describeKeywordDeployment(st13GyuneiSJagdDoga007, 4, 3, 3, 4, [{ trait: "neo zeon" }]);
  it("<Support 1> rests this Unit and gives another friendly Unit AP+1", () => {
    expectSupportAbility(st13GyuneiSJagdDoga007, 1);
  });
});
