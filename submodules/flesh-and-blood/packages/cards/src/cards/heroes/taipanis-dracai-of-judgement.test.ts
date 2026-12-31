import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { scepterOfPain } from "../weapons/scepter-of-pain.ts";
import { sigilOfAetherBlue } from "../instants/sigil-of-aether.ts";
import { cloudCoverRed } from "../instants/cloud-cover.ts";
import { cometCollisionRed } from "../actions/comet-collision.ts";
import { cometStormShockRed } from "../actions/comet-storm-shock.ts";
import { forkedLightningRed } from "../actions/forked-lightning.ts";
import { glyphOverlayRed } from "../actions/glyph-overlay.ts";
import { frostingRed } from "../actions/frosting.ts";
import { might } from "../tokens/might.ts";
import { snatchRed } from "../actions/snatch.ts";
import { markOfTheBlackWidowRed } from "../actions/mark-of-the-black-widow.ts";
import { cintariSellsword } from "../tokens/cintari-sellsword.ts";
import { dash } from "./dash.ts";
import { taipanisDracaiOfJudgement } from "./taipanis-dracai-of-judgement.ts";

/**
 * Taipanis, Dracai of Judgement (JDG001) — Draconic Adjudicator Hero.
 *
 * Printed: "The first time each turn another hero becomes the target of a
 * source that would deal lethal damage, you may discard a red card. If you
 * do, choose new targets for that source."
 *
 * Only the source that targeted that hero counts for lethality.
 * CR 1.8.5f keeps the original effect's targeting restrictions.
 */

describe("Taipanis, Dracai of Judgement (JDG001) AAA", () => {
  it("redirects a lethal spell to the only other legal target, even its caster", () => {
    const game = FabTestEngine.start(
      {
        hero: taipanisDracaiOfJudgement,
        hand: [frostingRed, markOfTheBlackWidowRed],
        arena: [might],
        life: 15,
        deck: 6,
      },
      { hero: dash, hand: [], life: 3, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Taipanis = game.as(taipanisDracaiOfJudgement);
    const Dash = game.as(dash);

    Taipanis.play(frostingRed, { target: Dash.id });
    game.untilIdle({ optionals: "accept" });

    expectFabPlayer(Dash).toHaveLife(3);
    expectFabPlayer(Taipanis).toHaveLife(12);
    expectFabCard(Taipanis, markOfTheBlackWidowRed).toBeIn("graveyard");
    expectFabCard(Taipanis, frostingRed).toBeIn("graveyard");
    expectFabCard(Taipanis, might).toBeIn("arena");
  });

  it("does not trigger for a nonlethal spell aimed at another hero", () => {
    const game = FabTestEngine.start(
      {
        hero: taipanisDracaiOfJudgement,
        hand: [frostingRed, markOfTheBlackWidowRed],
        life: 15,
        deck: 6,
      },
      { hero: dash, hand: [], life: 4, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Taipanis = game.as(taipanisDracaiOfJudgement);
    const Dash = game.as(dash);

    Taipanis.play(frostingRed, { target: Dash.id });
    game.untilIdle({ optionals: "accept" });

    expectFabPlayer(Dash).toHaveLife(1);
    expectFabPlayer(Taipanis).toHaveLife(15);
    expectFabCard(Taipanis, markOfTheBlackWidowRed).toBeIn("hand");
  });

  it.each([false, true])(
    "uses only the current Comet Collision damage (Starfall %s)",
    (starfall) => {
      const game = FabTestEngine.start(
        {
          hero: taipanisDracaiOfJudgement,
          hand: [cometCollisionRed, markOfTheBlackWidowRed, ...(starfall ? [cloudCoverRed] : [])],
          life: 15,
          deck: 6,
        },
        { hero: dash, hand: [], life: 4, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Taipanis = game.as(taipanisDracaiOfJudgement);
      const Dash = game.as(dash);
      if (starfall) {
        Taipanis.play(cloudCoverRed);
        game.passBoth();
        expectFabCard(Taipanis, cloudCoverRed).toBeIn("graveyard");
      }
      Taipanis.play(cometCollisionRed, { target: Dash });
      game.untilIdle({ optionals: "accept" });
      expectFabPlayer(Dash).toHaveLife(starfall ? 4 : 1);
      // Cloud Cover prevents three of the four damage after redirection.
      expectFabPlayer(Taipanis).toHaveLife(starfall ? 14 : 15);
      expectFabCard(Taipanis, markOfTheBlackWidowRed).toBeIn(starfall ? "graveyard" : "hand");
    },
  );

  it("redirects both assignments from the same lethal damage event", () => {
    const game = FabTestEngine.start(
      {
        hero: taipanisDracaiOfJudgement,
        hand: [forkedLightningRed, markOfTheBlackWidowRed],
        resourcePoints: 3,
        life: 15,
        deck: 6,
      },
      { hero: dash, hand: [], life: 4, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Taipanis = game.as(taipanisDracaiOfJudgement);
    const Dash = game.as(dash);
    game.playInstance(Taipanis.id, Taipanis.ref(forkedLightningRed).instanceId, {}, "explicit");
    Taipanis.targetRequired(Dash);
    Taipanis.targetRequired(Dash);
    game.untilIdle({ optionals: "accept" });
    expectFabPlayer(Dash).toHaveLife(4);
    expectFabPlayer(Taipanis).toHaveLife(11);
    expectFabCard(Taipanis, markOfTheBlackWidowRed).toBeIn("graveyard");
  });

  it("checks the second half of a melded source and redirects its declarations", () => {
    const game = FabTestEngine.start(
      {
        hero: taipanisDracaiOfJudgement,
        hand: [cometStormShockRed, markOfTheBlackWidowRed],
        resourcePoints: 6,
        life: 15,
        deck: 6,
      },
      { hero: dash, hand: [], life: 5, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Taipanis = game.as(taipanisDracaiOfJudgement);
    const Dash = game.as(dash);
    Taipanis.play(cometStormShockRed, {
      playMethod: { kind: "meld" },
      targetInstanceId: Dash.ref(dash).instanceId,
    });
    game.untilIdle({ optionals: "accept" });
    expectFabPlayer(Dash).toHaveLife(5);
    expectFabPlayer(Taipanis).toHaveLife(9);
    expectFabCard(Taipanis, markOfTheBlackWidowRed).toBeIn("graveyard");
  });

  it("CR 1.8.2 does not count a resolution-only X as known on declaration", () => {
    const game = FabTestEngine.start(
      {
        hero: taipanisDracaiOfJudgement,
        hand: [sigilOfAetherBlue, glyphOverlayRed, markOfTheBlackWidowRed],
        resourcePoints: 1,
        life: 15,
        deck: 6,
      },
      { hero: dash, hand: [], life: 4, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Taipanis = game.as(taipanisDracaiOfJudgement);
    const Dash = game.as(dash);
    Taipanis.play(sigilOfAetherBlue);
    game.passBoth();
    expectFabCard(Taipanis, sigilOfAetherBlue).toBeIn("arena");
    Taipanis.play(glyphOverlayRed, { target: Dash.id });
    game.untilIdle({ optionals: "accept" });
    expectFabCard(Taipanis, markOfTheBlackWidowRed).toBeIn("hand");
    expectFabPlayer(Taipanis).toHaveLife(15);
    expectFabPlayer(Dash).toHaveLife(0);
    game.assertGameEnded(Taipanis);
  });

  it("keeps the original weapon restriction and redirects to the opposing ally", () => {
    const game = FabTestEngine.start(
      {
        hero: taipanisDracaiOfJudgement,
        weapon1: [scepterOfPain],
        hand: [markOfTheBlackWidowRed],
        resourcePoints: 2,
        life: 15,
        deck: 6,
      },
      { hero: dash, arena: [cintariSellsword], hand: [], life: 1, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Taipanis = game.as(taipanisDracaiOfJudgement);
    const Dash = game.as(dash);
    const ally = Dash.ref(cintariSellsword);
    const before = game.objectLife(ally.instanceId);
    expect(before).toBeGreaterThan(1);
    Taipanis.activate(scepterOfPain);
    Taipanis.targetRequired(Dash);
    game.untilIdle({ optionals: "accept", entityTargets: "throw" });

    expectFabPlayer(Dash).toHaveLife(1);
    expectFabPlayer(Taipanis).toHaveLife(15).toHaveTokenCount("runechant", 1);
    expectFabCard(Taipanis, markOfTheBlackWidowRed).toBeIn("graveyard");
    expectFabCard(Dash, ally).toBeIn("arena");
    expect(game.objectLife(ally.instanceId)).toBe(before! - 1);
  });

  it("keeps the original target when the weapon has no other opposing living target", () => {
    const game = FabTestEngine.start(
      {
        hero: taipanisDracaiOfJudgement,
        weapon1: [scepterOfPain],
        hand: [markOfTheBlackWidowRed],
        resourcePoints: 2,
        life: 15,
        deck: 6,
      },
      { hero: dash, arena: [might], hand: [], life: 1, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Taipanis = game.as(taipanisDracaiOfJudgement);
    const Dash = game.as(dash);
    Taipanis.activate(scepterOfPain);
    game.untilIdle({ optionals: "accept" });

    expectFabCard(Taipanis, markOfTheBlackWidowRed).toBeIn("graveyard");
    expectFabPlayer(Taipanis).toHaveLife(15);
    expectFabPlayer(Dash).toHaveLife(0);
    game.assertGameEnded(Taipanis);
  });

  it("redirects the damage trigger after Sigil of Aether leaves the arena", () => {
    const game = FabTestEngine.start(
      {
        hero: taipanisDracaiOfJudgement,
        hand: [sigilOfAetherBlue, markOfTheBlackWidowRed],
        life: 15,
        deck: 8,
      },
      { hero: dash, hand: [], life: 1, deck: 8 },
      FAB_MANUAL_HARNESS,
    );
    const Taipanis = game.as(taipanisDracaiOfJudgement);
    const Dash = game.as(dash);
    Taipanis.play(sigilOfAetherBlue);
    game.passBoth();
    Taipanis.endTurn();
    game.untilIdle({ optionals: "decline" });
    Dash.endTurn();
    game.untilIdle({ optionals: "throw", entityTargets: "pause" });
    Taipanis.targetRequired(Dash);
    game.untilIdle({ optionals: "accept" });

    expectFabPlayer(Dash).toHaveLife(1);
    expectFabPlayer(Taipanis).toHaveLife(14);
    expectFabCard(Taipanis, sigilOfAetherBlue).toBeIn("graveyard");
    expectFabCard(Taipanis, markOfTheBlackWidowRed).toBeIn("graveyard");
  });

  it("happy: when another hero is targeted lethally, Taipanis retargets to a legal ally", () => {
    const game = FabTestEngine.start(
      {
        hero: taipanisDracaiOfJudgement,
        hand: [snatchRed, markOfTheBlackWidowRed],
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: dash,
        arena: [cintariSellsword],
        life: 3,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Taipanis = game.as(taipanisDracaiOfJudgement);
    const Dash = game.as(dash);

    Taipanis.playAttack(snatchRed, { stopAt: "on-attack" });
    Taipanis.accept();
    game.closeCombat({ ordering: "listed" });

    expectFabPlayer(Dash).toHaveLife(3);
    expectFabCard(Taipanis, markOfTheBlackWidowRed).toBeIn("graveyard");
    expect(Dash.zone("arena")).not.toContain(cintariSellsword.canonicalId);
  });

  it("boundary: Taipanis cannot use the ability to protect itself", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [snatchRed],
        actionPoints: 1,
        deck: 6,
      },
      {
        hero: taipanisDracaiOfJudgement,
        hand: [snatchRed],
        life: 3,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    const Taipanis = game.as(taipanisDracaiOfJudgement);

    Dash.playAttack(snatchRed);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Taipanis).toHaveLife(0);
    expectFabCard(Taipanis, snatchRed).toBeIn("hand");
  });

  it("timing: first time each turn — a second lethal attack is not retargeted", () => {
    const game = FabTestEngine.start(
      {
        hero: taipanisDracaiOfJudgement,
        hand: [snatchRed, snatchRed, markOfTheBlackWidowRed],
        actionPoints: 2,
        deck: 6,
      },
      {
        hero: dash,
        arena: [cintariSellsword],
        life: 3,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Taipanis = game.as(taipanisDracaiOfJudgement);
    const Dash = game.as(dash);

    Taipanis.playAttack(snatchRed, { stopAt: "on-attack" });
    Taipanis.accept();
    Taipanis.targetRequired(markOfTheBlackWidowRed);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(3);

    Taipanis.playAttack(snatchRed);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(0);
  });
});
