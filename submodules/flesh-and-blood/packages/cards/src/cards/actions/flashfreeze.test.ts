import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectCombat,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { snatchRed } from "./snatch.ts";
import { lexi } from "../heroes/lexi.ts";
import { weaveIceRed } from "./weave-ice.ts";
import { weaveLightningRed } from "./weave-lightning.ts";
import { flashfreezeRed } from "./flashfreeze.ts";

/**
 * Flashfreeze, Red (ELE092) — Elemental Action, cost 1, pitch 1, 2{d}.
 * Printed: 'If Flashfreeze was fused with an Ice card, attacks you control
 * this turn gain "When you attack with this, it gains dominate, unless the
 * defending hero pays {r}{r}."\nIf Flashfreeze was fused with a Lightning
 * card, attacks you control this turn gain "If this hits a hero, deal 3
 * damage to them."\nGo again'
 *
 * fab-rules Mode B handoff:
 *   citations: CR 8.3.17 (fusion, and-or Ice/Lightning), CR 5.3
 *     (resolution ability), CR 1.10.2b (unless-escape payment),
 *     CR 4.4.4 ("this turn" expiry).
 *   behaviorConstraints:
 *     - The Ice branch floats a dominate-unless-pay rider onto every attack
 *       controlled this turn; the Lightning branch floats a 3-damage hit
 *       rider; each branch is gated on its own fusion kind.
 *
 * CR 6.6.1 and 7.2.3. The Ice trigger resolves before defense. The
 * hit trigger uses the defending hero, even when both branches apply.
 */

describe("Flashfreeze (ELE092) AAA", () => {
  it.each([
    { fuseCards: [weaveIceRed], ice: true, lightning: false },
    { fuseCards: [weaveLightningRed], ice: false, lightning: true },
    { fuseCards: [weaveIceRed, weaveLightningRed], ice: true, lightning: true },
    { fuseCards: [], ice: false, lightning: false },
  ])(
    "Ice $ice grants dominate unless paid, Lightning $lightning adds three on hit",
    ({ fuseCards, ice, lightning }) => {
      const game = FabTestEngine.start(
        {
          hero: lexi,
          hand: [flashfreezeRed, snatchRed, ...fuseCards],
          resourcePoints: 1,
          actionPoints: 1,
          deck: 4,
        },
        { hero: dash, hand: [], life: 20, deck: 4 },
        FAB_MANUAL_HARNESS,
      );
      const Lexi = game.as(lexi);
      const Dash = game.as(dash);
      Lexi.play(flashfreezeRed, fuseCards.length ? { fuse: true, fuseCards } : {});
      game.untilIdle();
      expectFabCard(Lexi, flashfreezeRed).toBeIn("graveyard");
      expectFabPlayer(Lexi).toHaveAP(1);

      Lexi.attackWith(snatchRed);
      if (ice) expectCombat(game).toHaveKeyword("dominate");
      else expectCombat(game).notToHaveKeyword("dominate");
      expectFabPlayer(Dash).toHaveLife(20);
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(Dash).toHaveLife(lightning ? 13 : 16);
    },
  );

  it("the defending hero can pay two to avoid dominate", () => {
    const game = FabTestEngine.start(
      {
        hero: lexi,
        hand: [flashfreezeRed, weaveIceRed, snatchRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 4,
      },
      { hero: dash, hand: [], resourcePoints: 2, life: 20, deck: 4 },
      FAB_MANUAL_HARNESS,
    );
    const Lexi = game.as(lexi);
    const Dash = game.as(dash);
    Lexi.play(flashfreezeRed, { fuse: true, fuseCards: [weaveIceRed] });
    game.untilIdle();
    Lexi.playAttack(snatchRed, { stopAt: "on-attack" });
    game.advanceUntil({ stopAt: "defend", optionals: "accept" });
    expectFabPlayer(Dash).toHaveResourceCount(0);
    expectCombat(game).notToHaveKeyword("dominate");
  });

  it("boundary: blocks for its printed 2{d} from the defending side", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [snatchRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 4,
      },
      { hero: lexi, hand: [flashfreezeRed], life: 20, deck: 4 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    const Lexi = game.as(lexi);

    Dash.playAttack(snatchRed);
    game.advanceCombatTo("defend");
    Lexi.defendWith(flashfreezeRed);
    game.helpers.resolveRestOfCombat();

    // 4{p} − 2{d} = 2 damage.
    expectFabPlayer(Lexi).toHaveLife(18);
  });
});
