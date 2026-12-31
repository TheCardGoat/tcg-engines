import { describe, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { briar } from "../shared/test-recipients.ts";
import { lightningPressRed } from "../instants/lightning-press.ts";
import {
  inspireLightningRed,
  inspireLightningYellow,
  inspireLightningBlue,
} from "./inspire-lightning.ts";

/**
 * Inspire Lightning (ELE088) — Elemental Runeblade Action, Lightning Fusion.
 * Fused: deal 3 arcane. Unfused: no damage.
 */

describe("Inspire Lightning family AAA", () => {
  it.each([
    { card: inspireLightningRed, expected: 17 },
    { card: inspireLightningYellow, expected: 18 },
    { card: inspireLightningBlue, expected: 19 },
  ])("$card.slug deals arcane damage when fused with Lightning", ({ card, expected }) => {
    const game = FabTestEngine.start(
      {
        hero: briar,
        hand: [card, lightningPressRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);
    const Dash = game.as(dash);

    Briar.play(card, {
      fuse: true,
      fuseCards: [lightningPressRed],
      target: Dash.id,
    });
    game.passBoth();

    expectFabPlayer(Dash).toHaveLife(expected);
    expectFabCard(Briar, lightningPressRed).toBeIn("hand");
    expectFabCard(Briar, card).toBeIn("graveyard");
  });

  it("boundary: unfused deals no damage", () => {
    const game = FabTestEngine.start(
      { hero: briar, hand: [inspireLightningRed], resourcePoints: 1, actionPoints: 1, deck: 6 },
      { hero: dash, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);
    const Dash = game.as(dash);

    Briar.play(inspireLightningRed);
    game.passBoth();

    expectFabPlayer(Dash).toHaveLife(20);
    expectFabCard(Briar, inspireLightningRed).toBeIn("graveyard");
  });

  it("timing: after resolution the card is in the graveyard", () => {
    const game = FabTestEngine.start(
      { hero: briar, hand: [inspireLightningRed], resourcePoints: 1, actionPoints: 1, deck: 6 },
      { hero: dash, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Briar = game.as(briar);

    Briar.play(inspireLightningRed);
    game.passBoth();

    expectFabCard(Briar, inspireLightningRed).toBeIn("graveyard");
  });
});
