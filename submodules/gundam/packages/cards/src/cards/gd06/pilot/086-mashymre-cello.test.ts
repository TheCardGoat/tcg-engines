import { describe } from "vite-plus/test";
import { createMockUnit } from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { describePairingDiscount } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06MashymreCello086 } from "./086-mashymre-cello.ts";

/** @behavioral-proof complete */
describe("Mashymre Cello (GD06-086)", () => {
  describePlayLimits(gd06MashymreCello086, 3, 1);
  describePilotBurst(gd06MashymreCello086);
  describe("When playing this card from your hand and pairing it with a Unit with the [Mashymre Cello] link condition, it gets cost -1.", () => {
    describePairingDiscount(
      gd06MashymreCello086,
      3,
      () =>
        ["[Mashymre Cello]", "[Another] / [Mashymre Cello]"].map((linkCondition) =>
          createMockUnit({ linkCondition }),
        ),
      () => [
        createMockUnit({ linkCondition: "(Neo Zeon) Trait" }),
        createMockUnit({ name: "Mashymre Cello", linkCondition: "[Mashymre]" }),
        createMockUnit({ linkCondition: "[Mashymre Cello Jr.]" }),
      ],
    );
  });
});
