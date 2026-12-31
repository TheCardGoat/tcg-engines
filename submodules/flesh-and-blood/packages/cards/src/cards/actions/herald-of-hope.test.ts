import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { heraldOfHopeRed, heraldOfHopeYellow, heraldOfHopeBlue } from "./herald-of-hope.ts";
import { prism } from "../heroes/prism.ts";
import { dash } from "../heroes/dash.ts";
import { nimblismBlue } from "../actions/nimblism.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("Herald of Hope", () => {
  it.each([
    [heraldOfHopeRed, 6],
    [heraldOfHopeYellow, 5],
    [heraldOfHopeBlue, 4],
  ] as const)("moves the hitting herald into soul and gains one life for %s", (herald, power) => {
    const game = FabTestEngine.start(
      { hero: prism, life: 12, hand: [herald], resourcePoints: 1, actionPoints: 1, deck: 6 },
      { hero: dash, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    Prism.playAttack(herald);
    expectFabPlayer(Prism).toHaveLife(12);
    game.closeCombat();
    expectFabCard(Prism, herald).toBeIn("soul");
    expectFabPlayer(Prism).toHaveLife(13);
    expectFabPlayer(game.as(dash)).toHaveLife(20 - power);
  });
  it("does not heal or move a fully defended herald to the soul", () => {
    const game = FabTestEngine.start(
      {
        hero: prism,
        life: 12,
        hand: [heraldOfHopeBlue],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [nimblismBlue, snatchRed], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prism);
    Prism.playAttack(heraldOfHopeBlue);
    game.as(dash).defendWith(nimblismBlue, snatchRed);
    game.closeCombat();
    expectFabCard(Prism, heraldOfHopeBlue).toBeIn("graveyard");
    expectFabPlayer(Prism).toHaveLife(12);
  });
});
