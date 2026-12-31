import { describe, it } from "vite-plus/test";
import {
  describeKeywordDeployment,
  expectBreachAbility,
} from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { st14FullArmorUnicornGundamUnicornMode007 } from "./007-full-armor-unicorn-gundam-unicorn-mode.ts";

/** @behavioral-proof complete */
describe("Full Armor Unicorn Gundam (Unicorn Mode) (ST14-007)", () => {
  describePlayLimits(st14FullArmorUnicornGundamUnicornMode007, 5, 3);
  describeKeywordDeployment(st14FullArmorUnicornGundamUnicornMode007, 5, 3, 4, 4, [
    { name: "Banagher Links" },
  ]);
  it("<Breach> deals 3 damage to a Base after destroying an enemy Unit", () => {
    expectBreachAbility(st14FullArmorUnicornGundamUnicornMode007, 3);
  });
});
