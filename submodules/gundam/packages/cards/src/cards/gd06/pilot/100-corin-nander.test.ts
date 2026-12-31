import { describe } from "vite-plus/test";
import { createMockUnit } from "@tcg/gundam-engine";
import {
  describePlayLimits,
  describePilotBurst,
} from "../../../test-helpers/printed-play-test-helpers.ts";
import { describePairingDiscount } from "../../../test-helpers/printed-play-test-helpers.ts";
import { gd06CorinNander100 } from "./100-corin-nander.ts";

/** @behavioral-proof complete */
describe("Corin Nander (GD06-100)", () => {
  describePlayLimits(gd06CorinNander100, 4, 1);
  describePilotBurst(gd06CorinNander100);
  describe("When playing this card from your hand and pairing it with a (Dianna Counter) Unit that is Lv.5 or higher, it gets cost -1.", () => {
    describePairingDiscount(
      gd06CorinNander100,
      4,
      () => [5, 6].map((level) => createMockUnit({ level, traits: ["dianna counter"] })),
      () => [
        createMockUnit({ level: 4, traits: ["dianna counter"] }),
        createMockUnit({ level: 5, traits: ["moonrace"], linkCondition: "[Corin Nander]" }),
      ],
    );
  });
});
