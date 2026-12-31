import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { pulseOfIsenloftBlue } from "../defense-reactions/pulse-of-isenloft.ts";
import { strengthOfSequoiaRed } from "./strength-of-sequoia.ts";
import { dash } from "../heroes/dash.ts";
import { weaveIceRed } from "./weave-ice.ts";
import { oldhim } from "../heroes/oldhim.ts";
import { aetherIceveinYellow } from "./aether-icevein.ts";
import {
  isenhowlWeathervaneRed,
  isenhowlWeathervaneYellow,
  isenhowlWeathervaneBlue,
} from "./isenhowl-weathervane.ts";

/**
 * Isenhowl Weathervane Red (UPR141) — Ice Action. Go again.
 *
 * Printed: The next time you Ice fuse this turn, create 4 Frostbite
 * tokens under target hero's control.
 */

describe("Isenhowl Weathervane (UPR141) AAA", () => {
  it.each([
    { card: isenhowlWeathervaneRed, amount: 4, self: false },
    { card: isenhowlWeathervaneYellow, amount: 3, self: true },
    { card: isenhowlWeathervaneBlue, amount: 2, self: false },
  ])(
    "after Ice fusion the trigger chooses a hero for $amount tokens (self=$self)",
    ({ card, amount, self }) => {
      const game = FabTestEngine.start(
        {
          hero: oldhim,
          hand: [card, aetherIceveinYellow, weaveIceRed],
          resourcePoints: 5,
          actionPoints: 2,
          deck: 6,
        },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Oldhim = game.as(oldhim);
      const Dash = game.as(dash);

      Oldhim.play(card);
      game.helpers.resolveUntilIdle();

      // The next Ice fuse (Aether Icevein revealing the Ice card) triggers.
      game.playInstance(
        Oldhim.id,
        Oldhim.ref(aetherIceveinYellow).instanceId,
        {
          fuse: true,
          fuseCards: [weaveIceRed],
        },
        "explicit",
      );
      Oldhim.targetRequired(Dash);
      Oldhim.targetRequired(self ? Oldhim : Dash);
      game.passBoth();
      expectFabPlayer(Dash).toHaveLife(20);
      expectFabPlayer(self ? Oldhim : Dash).toHaveTokenCount("frostbite", amount);
      // Dash (the damaged hero) declines the {r}{r} escape and discards nothing
      // from an empty hand.
      game.helpers.resolveUntilIdle({ optionalBoolean: false });

      expectFabPlayer(Dash).toHaveLife(16); // 20 - 4 arcane from the trigger play
      expectFabPlayer(Oldhim).toHaveTokenCount("frostbite", self ? amount : 0);
      expectFabPlayer(Dash).toHaveTokenCount("frostbite", self ? 0 : amount);
    },
  );

  it("does not spend the effect on Earth Fusion with a dual-talent reveal", () => {
    const game = FabTestEngine.start(
      {
        hero: oldhim,
        hand: [
          isenhowlWeathervaneRed,
          strengthOfSequoiaRed,
          pulseOfIsenloftBlue,
          aetherIceveinYellow,
          weaveIceRed,
        ],
        resourcePoints: 9,
        actionPoints: 3,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Oldhim = game.as(oldhim);
    const Dash = game.as(dash);
    Oldhim.play(isenhowlWeathervaneRed);
    game.helpers.resolveUntilIdle();
    Oldhim.play(strengthOfSequoiaRed, { fuse: true, fuseCards: [pulseOfIsenloftBlue] });
    game.helpers.resolveUntilIdle({
      entityTargets: "minimum",
      optionalBoolean: false,
      ordering: "listed",
    });
    expectFabPlayer(Dash).toHaveTokenCount("frostbite", 0);
    expectFabPlayer(Oldhim).toHaveTokenCount("frostbite", 0);
    game.playInstance(
      Oldhim.id,
      Oldhim.ref(aetherIceveinYellow).instanceId,
      { fuse: true, fuseCards: [weaveIceRed] },
      "explicit",
    );
    Oldhim.targetRequired(Dash);
    Oldhim.targetRequired(Dash);
    game.passBoth();
    expectFabPlayer(Dash).toHaveTokenCount("frostbite", 4);
  });

  it("boundary: without a later Ice fuse no Frostbites are created", () => {
    const game = FabTestEngine.start(
      {
        hero: oldhim,
        hand: [isenhowlWeathervaneRed, weaveIceRed],
        resourcePoints: 5,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Oldhim = game.as(oldhim);
    const Dash = game.as(dash);

    Oldhim.play(isenhowlWeathervaneRed);
    game.helpers.resolveUntilIdle();

    expectFabPlayer(Oldhim).toHaveTokenCount("frostbite", 0);
    expectFabPlayer(Dash).toHaveTokenCount("frostbite", 0);
  });
});
