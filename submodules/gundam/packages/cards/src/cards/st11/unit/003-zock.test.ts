import { describe, it } from "vite-plus/test";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";
import {
  testCompanionBlocker,
  expectEstablishedBlock,
} from "../../../test-helpers/keyword-behavior-test-helpers.ts";
import { st11Zock003 } from "./003-zock.ts";

/** @behavioral-proof complete */
describe("Zock (ST11-003)", () => {
  describePlayLimits(st11Zock003, 3, 2);
  describe("While another friendly (Marine) Unit is in play, this Unit gains <Blocker>. (Rest this Unit to change the attack target to it.)", () => {
    testCompanionBlocker(st11Zock003, "marine");
    it("Q428 keeps an established block when its last companion leaves play", () =>
      expectEstablishedBlock(st11Zock003, { companion: "marine" }));
  });
});
