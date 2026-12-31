import { describe, it } from "vite-plus/test";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  testCompanionBlocker,
  expectEstablishedBlock,
} from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { gd06Gquuuuuux017 } from "./017-gquuuuuux.ts";

/** @behavioral-proof complete */
describe("GQuuuuuuX (GD06-017)", () => {
  describePlayLimits(gd06Gquuuuuux017, 3, 2);

  // Continuous grant. The controller does not select a target.
  describe("While another friendly (Alphacide) Unit is in play, this Unit gains<Blocker>.", () => {
    testCompanionBlocker(gd06Gquuuuuux017, "alphacide");
    it("keeps the block after the companion leaves", () =>
      expectEstablishedBlock(gd06Gquuuuuux017, { companion: "alphacide" }));
  });
});
