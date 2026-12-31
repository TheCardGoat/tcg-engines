import { describe, it } from "vite-plus/test";
import {
  describeKeywordDeployment,
  expectBlockerAbility,
} from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06CannonIllfuto077 } from "./077-cannon-illfuto.ts";

/** @behavioral-proof complete */
describe("Cannon Illfuto (GD06-077)", () => {
  describePlayLimits(gd06CannonIllfuto077, 3, 2);
  describeKeywordDeployment(gd06CannonIllfuto077, 3, 2, 3, 3, []);
  it("<Blocker> redirects an attack only while active", () => {
    expectBlockerAbility(gd06CannonIllfuto077);
  });
});
