import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { codexOfExertionYellow } from "./codex-of-exertion.ts";
import { bravo } from "../heroes/bravo.ts";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "../actions/snatch.ts";
import { nimblismBlue } from "../actions/nimblism.ts";

describe("Codex of Exertion (OBK231) AAA", () => {
  it.each([
    [true, true],
    [false, true],
    [true, false],
    [false, false],
  ] as const)("draws only for heroes who returned a card, you = %s, them = %s", (self, other) => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [codexOfExertionYellow],
        arsenal: self ? [snatchRed] : [],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], arsenal: other ? [nimblismBlue] : [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(codexOfExertionYellow);
    game.untilIdle({ ordering: "listed" });
    expectFabPlayer(Bravo)
      .toHaveHandCount(self ? 2 : 0)
      .toHaveAP(1)
      .toHaveTokenCount("ponder", 1);
    expectFabPlayer(Dash)
      .toHaveHandCount(other ? 2 : 0)
      .toHaveTokenCount("exertion", 1);
    if (self) expectFabCard(Bravo, snatchRed).toBeIn("hand");
    if (other) expectFabCard(Dash, nimblismBlue).toBeIn("hand");
  });
});
