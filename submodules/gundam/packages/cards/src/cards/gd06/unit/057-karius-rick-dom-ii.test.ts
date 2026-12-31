import { describe, it } from "vite-plus/test";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  testCompanionBlocker,
  expectEstablishedBlock,
} from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { gd06KariusRickDom057 } from "./057-karius-rick-dom-ii.ts";

/** @behavioral-proof complete */
describe("Karius' Rick Dom \u2161 (GD06-057)", () => {
  describePlayLimits(gd06KariusRickDom057, 3, 2);

  // Continuous grant. The controller does not select a target.
  describe("While you have another (Delaz Fleet) Unit in play, this Unit gains<Blocker>.", () => {
    testCompanionBlocker(gd06KariusRickDom057, "delaz fleet");
    it("keeps the block after the companion leaves", () =>
      expectEstablishedBlock(gd06KariusRickDom057, { companion: "delaz fleet" }));
  });
});
