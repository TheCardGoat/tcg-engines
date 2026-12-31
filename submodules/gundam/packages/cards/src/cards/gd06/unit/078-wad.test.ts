import { describe, it, expect } from "vite-plus/test";
import {
  GundamTestEngine,
  PLAYER_ONE,
  PLAYER_TWO,
  activeResources,
  createMockUnit,
  expectSuccess,
  expectFailure,
} from "@tcg/gundam-engine";
import { describePlayLimits } from "../../../test-helpers/printed-play-test-helpers.ts";

import { gd06Wad078 } from "./078-wad.ts";

/** @behavioral-proof complete */
describe("WaD (GD06-078)", () => {
  describePlayLimits(gd06Wad078, 1, 1);
  describe("【Activate･Main】③, rest this Unit：If you have another (Dianna Counter) Unit in play, choose 1 enemy Unit that is Lv.4 or lower. Rest it.", () => {
    it.each([
      [3, true, false],
      [4, true, false],
      [3, false, false],
      [2, true, false],
      [3, true, true],
    ] as const)(
      "requires three Resources and a ready source (active %i, another Dianna Counter %s, rested %s)",
      (active, companion, rested) => {
        const game = GundamTestEngine.create(
          {
            play: [
              { card: gd06Wad078, exhausted: rested },
              createMockUnit({ traits: [companion ? "dianna counter" : "zeon"] }),
            ],
            resourceArea: activeResources(active),
          },
          { play: [1, 4, 5].map((level) => createMockUnit({ level, traits: ["dianna counter"] })) },
        );
        const p = game.asPlayer(PLAYER_ONE),
          op = game.asPlayer(PLAYER_TWO);
        const ids = op.getCardsInZone("battleArea");
        const rest = (id: string) => p.activateAbility(gd06Wad078, 0, { targets: [id] });
        expectFailure(rest(ids[2]!));
        expectFailure(rest(p.getCardsInZone("battleArea")[1]!));
        const success = active >= 3 && companion && !rested;
        if (success) expectSuccess(rest(ids[1]!));
        else expectFailure(rest(ids[1]!));
        expect(p.isExhausted(gd06Wad078)).toBe(rested || success);
        expect(p.getCardsInZone("resourceArea").filter((id) => p.isExhausted(id))).toHaveLength(
          success ? 3 : 0,
        );
        expect(ids.map((id) => op.isExhausted(id))).toEqual([false, success, false]);
      },
    );
  });
});
