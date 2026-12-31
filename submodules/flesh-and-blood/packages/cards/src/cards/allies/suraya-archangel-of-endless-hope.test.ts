import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectCombat,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { surayaArchangelOfEndlessHope } from "./suraya-archangel-of-endless-hope.ts";
import { prism } from "../heroes/prism.ts";
import { dash } from "../heroes/dash.ts";

describe("Suraya, Archangel of Endless Hope", () => {
  it("attacks for four without gaining life for an attack", () => {
    const game = FabTestEngine.start(
      {
        hero: prism,
        life: 15,
        arena: [surayaArchangelOfEndlessHope],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    Prism.activateAttack(surayaArchangelOfEndlessHope);
    expectCombat(game).toHaveAttackPower(4);
    game.closeCombat();
    expectFabPlayer(Prism).toHaveLife(15);
    expectFabPlayer(game.as(dash)).toHaveLife(16);
  });
});
