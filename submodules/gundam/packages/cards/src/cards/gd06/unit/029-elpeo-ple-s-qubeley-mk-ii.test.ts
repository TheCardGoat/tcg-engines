import { describe, it } from "vite-plus/test";
import {
  describeKeywordDeployment,
  expectBreachAbility,
} from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06ElpeoPleSQubeleyMk029 } from "./029-elpeo-ple-s-qubeley-mk-ii.ts";

/** @behavioral-proof complete */
describe("Elpeo Ple's Qubeley Mk-Ⅱ (GD06-029)", () => {
  describePlayLimits(gd06ElpeoPleSQubeleyMk029, 4, 3);
  describeKeywordDeployment(gd06ElpeoPleSQubeleyMk029, 4, 3, 4, 3, [{ name: "Elpeo Ple" }]);
  it("<Breach> deals 3 damage to a Base after destroying an enemy Unit", () => {
    expectBreachAbility(gd06ElpeoPleSQubeleyMk029, 3);
  });
});
