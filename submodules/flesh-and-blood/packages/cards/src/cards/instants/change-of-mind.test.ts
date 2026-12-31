import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { changeOfMindBlue } from "./change-of-mind.ts";
import { minGenius } from "../heroes/min-genius.ts";
import { dash } from "../heroes/dash.ts";
import { brainwaveReformer } from "../equipment/brainwave-reformer.ts";
import { woundingBlowRed } from "../actions/wounding-blow.ts";
import { PHYSICAL_STRUCTURED_CARDS_BY_CANONICAL_ID } from "../../runtime-registry.ts";
const physical = PHYSICAL_STRUCTURED_CARDS_BY_CANONICAL_ID.get(minGenius.canonicalId)!;
describe("Change of Mind (OBK009) AAA", () => {
  it.each([true, false])(
    "awards only the bonus of the destination face, flip to front = %s",
    (front) => {
      const game = FabTestEngine.start(
        {
          hero: physical,
          hand: [changeOfMindBlue, woundingBlowRed],
          head: [brainwaveReformer],
          deck: 6,
          actionPoints: 1,
        },
        { hero: dash, life: 20, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Min = game.as(physical);
      if (front) {
        Min.activate(brainwaveReformer);
        game.untilIdle();
      }
      Min.play(changeOfMindBlue);
      game.untilIdle();
      expectFabCard(Min, physical).toHaveName(front ? "Min, Genius" : "Min, Mad");
      expectFabPlayer(Min)
        .toHaveResourceCount(front ? 2 : 0)
        .toHaveAP(1);
      Min.playAttack(woundingBlowRed);
      game.closeCombat();
      expectFabPlayer(game.as(dash)).toHaveLife(front ? 16 : 14);
    },
  );
});
