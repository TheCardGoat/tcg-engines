import { describe, it } from "vite-plus/test";
import {
  describeKeywordDeployment,
  expectBlockerAbility,
} from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st14GundamNt1FullArmor002 } from "./002-gundam-nt-1-full-armor.ts";

/** @behavioral-proof complete */
describe("Gundam NT-1 Full Armor (ST14-002)", () => {
  describePlayLimits(st14GundamNt1FullArmor002, 5, 4);
  describeKeywordDeployment(st14GundamNt1FullArmor002, 5, 4, 4, 4, [
    { trait: "newtype" },
    { name: "Christina Mackenzie" },
  ]);
  it("<Blocker> redirects an attack only while active", () => {
    expectBlockerAbility(st14GundamNt1FullArmor002);
  });
});
