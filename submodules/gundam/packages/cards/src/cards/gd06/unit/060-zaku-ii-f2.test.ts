import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  activeResources,
  expectSuccess,
  PLAYER_ONE,
  createMockUnit,
  createMockCommand,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06ZakuF2060 } from "./060-zaku-ii-f2.ts";

/** @behavioral-proof complete */
describe("Zaku \u2161 F2 (GD06-060)", () => {
  describePlayLimits(gd06ZakuF2060, 2, 1);
  describe("While there are 4 or more (Zeon) Unit cards in your trash, this Unit gets AP+1.", () => {
    it.each([2, 3, 4, 5])("counts %i Zeon Unit cards only in the controller's trash", (count) => {
      const zeon = () => createMockUnit({ traits: ["zeon"] });
      const p = GundamTestEngine.create(
        {
          play: [zeon()],
          hand: [zeon(), gd06ZakuF2060],
          resourceArea: activeResources(2),
          trash: [
            ...Array.from({ length: count }, zeon),
            createMockUnit({ traits: ["neo zeon"] }),
            createMockCommand({ traits: ["zeon"] }),
          ],
        },
        { trash: [zeon(), zeon()] },
      ).asPlayer(PLAYER_ONE);
      expectSuccess(p.deployUnit(gd06ZakuF2060));
      expect(p.getVisibleCard(gd06ZakuF2060)?.effectiveAp).toBe(count >= 4 ? 3 : 2);
      expect(p.getVisibleCard(p.getCardsInZone("battleArea")[0]!)?.effectiveAp).toBe(2);
    });
  });
});
