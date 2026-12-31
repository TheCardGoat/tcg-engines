import { describe, it, expect } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
  fabToken,
} from "@tcg/flesh-and-blood-engine/testing";
import { theSpiderSCutRed, theSpiderSCutYellow, theSpiderSCutBlue } from "./the-spider-s-cut.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";

describe("The Spider's Cut (MPA046) AAA", () => {
  it.each([theSpiderSCutRed, theSpiderSCutYellow, theSpiderSCutBlue])(
    "destroys the Silver before %s hits and earns two new tokens",
    (card) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          arena: [fabToken("silver")],
          hand: [card],
          resourcePoints: 1,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      Bravo.playAttack(card, { entityTargets: "maximum" });
      expectFabPlayer(Bravo).toHaveTokenCount("silver", 0);
      game.closeCombat();
      expectFabPlayer(Bravo).toHaveTokenCount("silver", 2);
    },
  );
  it("cannot start without a Silver", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [theSpiderSCutRed], resourcePoints: 1, actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    expect(() => Bravo.playAttack(theSpiderSCutRed)).toThrow();
    expectFabCard(Bravo, theSpiderSCutRed).toBeIn("hand");
    expectFabPlayer(Bravo).toHaveResourceCount(1).toHaveAP(1);
  });
});
