import { describe, it } from "vite-plus/test";
import {
  describeKeywordDeployment,
  expectBlockerAbility,
} from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st11AbyssGundam010 } from "./010-abyss-gundam.ts";

/** @behavioral-proof complete */
describe("Abyss Gundam (ST11-010)", () => {
  describePlayLimits(st11AbyssGundam010, 4, 3);
  describeKeywordDeployment(st11AbyssGundam010, 4, 3, 4, 3, [{ name: "Auel Neider" }]);
  it("<Blocker> redirects an attack only while active", () => {
    expectBlockerAbility(st11AbyssGundam010);
  });
});
