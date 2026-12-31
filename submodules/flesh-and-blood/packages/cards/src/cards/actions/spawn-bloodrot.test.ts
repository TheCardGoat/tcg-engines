import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { spawnBloodrotRed } from "./spawn-bloodrot.ts";
import { arakni } from "../heroes/arakni.ts";
import { uzuri } from "../heroes/uzuri.ts";
import { dash } from "../heroes/dash.ts";

describe("Spawn Bloodrot (MPA100) AAA", () => {
  it.each([
    [uzuri, 1],
    [dash, 0],
  ] as const)("checks the hit hero's Assassin type for %s", (defender, count) => {
    const game = FabTestEngine.start(
      { hero: arakni, hand: [spawnBloodrotRed], actionPoints: 1, resourcePoints: 1, deck: 6 },
      { hero: defender, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Arakni = game.as(arakni);
    Arakni.playAttack(spawnBloodrotRed);
    game.closeCombat();
    expectFabPlayer(game.as(defender)).toHaveLife(15);
    expectFabPlayer(game.as(defender)).toHaveTokenCount("bloodrot-pox", count);
    expectFabPlayer(Arakni).toHaveTokenCount("bloodrot-pox", 0);
  });
});
