import { describe, it } from "vitest";
import {
  expectCombat,
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { blessingOfFocusRed } from "./blessing-of-focus.ts";
import { genesisYellow } from "../instants/genesis.ts";
import { bravo } from "../heroes/bravo.ts";
import { comeToFightRed, comeToFightYellow } from "./come-to-fight.ts";
import { nimblismBlue, nimblismRed } from "./nimblism.ts";
import { might } from "../tokens/might.ts";
import { cutTheSmallTalkYellow } from "./cut-the-small-talk.ts";

/**
 * Cut the Small Talk (SUP174) — Guardian Action - Attack, cost 0, 3{p}, 3{d}.
 * Printed: "If this has {p} greater than its base, it gets +1{p}.
 * Tower - If this has 13 or more {p}, it gets \"When this hits a hero, destroy
 * all auras they control.\""
 */

describe("Cut the Small Talk (SUP174) AAA", () => {
  it("happy: at printed 3{p} the attack stays 3{p}", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [cutTheSmallTalkYellow],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );

    game.as(bravo).playAttack(cutTheSmallTalkYellow);
    game.advanceCombatTo("defend");
    expectCombat(game).toHaveAttackPower(3);
  });

  it("boundary: Nimblism makes {p} greater than base, then this gets +1 more (5 total)", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [nimblismBlue, cutTheSmallTalkYellow],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.play(nimblismBlue);
    game.helpers.resolveUntilIdle();
    Bravo.playAttack(cutTheSmallTalkYellow);
    game.advanceCombatTo("defend");
    expectCombat(game).toHaveAttackPower(5);
  });

  it("timing: at 3{p} Tower does not destroy auras the defending hero controls", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [cutTheSmallTalkYellow],
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: dash,
        arena: [might],
        hand: [],
        life: 20,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    Bravo.playAttack(cutTheSmallTalkYellow);
    game.helpers.resolveRestOfCombat();

    expectFabPlayer(Dash).toHaveLife(17);
    expectFabCard(Dash, might).toBeIn("arena");
  });

  it.each([
    { boost: comeToFightYellow, power: 12, tower: false },
    { boost: comeToFightRed, power: 13, tower: true },
  ])(
    "tower only destroys all opposing auras at 13 power ($power dealt)",
    ({ boost, power, tower }) => {
      const game = FabTestEngine.start(
        {
          hero: bravo,
          hand: [nimblismRed, nimblismRed, boost, cutTheSmallTalkYellow],
          resourcePoints: 1,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, arena: [might, might], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Bravo = game.as(bravo);
      const Dash = game.as(dash);
      // Resolve the two copies of Nimblism by instance, then Come to Fight.
      for (const action of [...Bravo.cardsIn("hand", nimblismRed), boost]) {
        Bravo.must.play(action);
        game.untilIdle();
      }
      Bravo.playAttack(cutTheSmallTalkYellow);
      // 3 base, +6 from Nimblism, +2 or +3 from Come to Fight and +1 for exceeding base.
      expectCombat(game).toHaveAttackPower(power);
      game.closeCombat();
      expectFabPlayer(Dash).toHaveLife(20 - power);
      expectFabPlayer(Dash).toHaveTokenCount("might", tower ? 0 : 2);
    },
  );

  it("applies Tower on a hit at exactly 13 power", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [nimblismRed, nimblismRed, nimblismRed, cutTheSmallTalkYellow],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], arena: [genesisYellow, blessingOfFocusRed], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);

    for (let i = 0; i < 3; i++) {
      Bravo.play(nimblismRed);
      game.passBoth();
    }
    Bravo.playAttack(cutTheSmallTalkYellow);
    expectCombat(game).toHaveAttackPower(13);
    game.closeCombat();

    expectFabPlayer(Dash).toHaveLife(7);
    expectFabCard(Dash, genesisYellow).toBeIn("graveyard");
    expectFabCard(Dash, blessingOfFocusRed).toBeIn("graveyard");
  });
});
