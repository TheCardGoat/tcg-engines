import { describe, expect, it } from "vitest";
import {
  expectCombat,
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import {
  createFabMatchContext,
  restoreFabMatchSnapshot,
  serializeFabMatchSnapshot,
} from "@tcg/flesh-and-blood-engine/runtime";
import { spectralShield } from "../tokens/spectral-shield.ts";
import { chivalryBlue } from "../blocks/chivalry.ts";
import { cintariSellsword } from "../tokens/cintari-sellsword.ts";
import { kyloria } from "../allies/kyloria.ts";
import { shimmersOfSilverBlue } from "./shimmers-of-silver.ts";
import { snatchRed } from "./snatch.ts";
import { azalea } from "../heroes/azalea.ts";
import { dash } from "../heroes/dash.ts";
import { deathDealer } from "../shared/test-recipients.ts";
import { barbedBarrageRed } from "./barbed-barrage.ts";

/**
 * Barbed Barrage, Red (SEA098) — Ranger Arrow Attack Action.
 *
 * Printed: "As an additional cost to play this, you may pay {r}{r}{r}. If you
 * do, this attacks an additional target." (cost 1, 5{p}, 3{d})
 */

describe("Barbed Barrage (SEA098) AAA", () => {
  it("happy: declining the optional 3{r} still attacks the defending hero for 5{p}", () => {
    const game = FabTestEngine.start(
      {
        hero: azalea,
        weapon1: [deathDealer],
        arsenal: [{ card: barbedBarrageRed, state: { faceDown: false } }],
        resourcePoints: 4,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Azalea = game.as(azalea);

    Azalea.attackWith(barbedBarrageRed, { from: "arsenal" });
    expectCombat(game).toHaveAttackPower(5);
    expectFabPlayer(Azalea).toHaveResourceCount(3);
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(game.as(dash)).toHaveLife(15);
    expectFabCard(Azalea, barbedBarrageRed).toBeIn("graveyard");
  });

  it("boundary: the arrow cannot be played from hand even with a bow", () => {
    const game = FabTestEngine.start(
      {
        hero: azalea,
        weapon1: [deathDealer],
        hand: [barbedBarrageRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Azalea = game.as(azalea);

    expect(() => Azalea.playAttack(barbedBarrageRed)).toThrow();
    expectFabCard(Azalea, barbedBarrageRed).toBeIn("hand");
  });

  it.each(["hero", "ally"] as const)(
    "pays once for two targets, %s first, and assigns the block only to the hero",
    (first) => {
      const game = FabTestEngine.start(
        {
          hero: azalea,
          weapon1: [deathDealer],
          arsenal: [barbedBarrageRed],
          resourcePoints: 4,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, arena: [kyloria], hand: [chivalryBlue], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const defender = game.as(dash);
      const ally = defender.findCardInZone("arena", kyloria);
      const [target, additionalTarget] =
        first === "hero" ? ([defender.id, ally] as const) : ([ally, defender.id] as const);
      game.as(azalea).attackWith(barbedBarrageRed, { from: "arsenal", target, additionalTarget });
      expectFabPlayer(game.as(azalea)).toHaveResourceCount(0);
      const state = game.getState();
      const restored = FabTestEngine.fromState(
        restoreFabMatchSnapshot(
          serializeFabMatchSnapshot(state),
          createFabMatchContext(state.cardDefinitions, state.publicCardIdentities),
        ),
      );
      for (const match of [game, restored]) {
        const Dash = match.as(dash);
        Dash.defendWith(chivalryBlue);
        match.helpers.resolveRestOfCombat();
        expectFabPlayer(Dash).toHaveLife(18);
        expect(Dash.zone("arena")).not.toContain(kyloria.canonicalId);
        expectFabCard(Dash, chivalryBlue).toBeIn("graveyard");
        const hits = match.committedEvents().filter((e) => e.name === "hit");
        expect(hits.map((e) => e.data.damage)).toEqual(first === "hero" ? [2, 5] : [5, 2]);
        expectFabCard(match.as(azalea), barbedBarrageRed).toBeIn("graveyard");
      }
    },
  );

  it.each(["hero", "spectra"] as const)(
    "destroys Spectra on declaration and keeps the attack on the hero, %s first",
    (first) => {
      const game = FabTestEngine.start(
        {
          hero: azalea,
          weapon1: [deathDealer],
          arsenal: [barbedBarrageRed],
          resourcePoints: 4,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, arena: [shimmersOfSilverBlue], hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Dash = game.as(dash);
      const aura = Dash.findCardInZone("arena", shimmersOfSilverBlue);
      game.as(azalea).attackWith(barbedBarrageRed, {
        from: "arsenal",
        target: first === "hero" ? Dash.id : aura,
        additionalTarget: first === "hero" ? aura : Dash.id,
      });
      expectFabCard(Dash, shimmersOfSilverBlue).toBeIn("graveyard");
      expectFabPlayer(game.as(azalea)).toHaveResourceCount(0);
      game.helpers.resolveRestOfCombat();
      expectFabPlayer(Dash).toHaveLife(15);
      expect(game.committedEvents().filter((e) => e.name === "hit")).toHaveLength(1);
    },
  );

  it("pitches the additional cost and applies Ward only to damage dealt to the hero", () => {
    const game = FabTestEngine.start(
      {
        hero: azalea,
        weapon1: [deathDealer],
        arsenal: [barbedBarrageRed],
        hand: [chivalryBlue],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: [kyloria, spectralShield], hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const defender = game.as(dash);
    const ally = defender.findCardInZone("arena", kyloria);
    game.as(azalea).attackWith(barbedBarrageRed, {
      from: "arsenal",
      target: ally,
      additionalTarget: defender.id,
      pitch: chivalryBlue,
    });
    expectFabCard(game.as(azalea), chivalryBlue).toBeIn("pitch");
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(defender).toHaveLife(16);
    expect(defender.zone("arena")).toHaveLength(0);
    expect(
      game
        .committedEvents()
        .filter((e) => e.name === "hit")
        .map((e) => e.data.damage),
    ).toEqual([5, 4]);
  });

  it("can attack two distinct allies without attacking their controller", () => {
    const game = FabTestEngine.start(
      {
        hero: azalea,
        weapon1: [deathDealer],
        arsenal: [barbedBarrageRed],
        resourcePoints: 4,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: [kyloria, cintariSellsword], hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    game.as(azalea).attackWith(barbedBarrageRed, {
      from: "arsenal",
      target: Dash.findCardInZone("arena", kyloria),
      additionalTarget: Dash.findCardInZone("arena", cintariSellsword),
    });
    game.helpers.resolveRestOfCombat();
    expectFabPlayer(Dash).toHaveLife(20);
    expect(Dash.zone("arena")).toHaveLength(0);
    expect(game.committedEvents().filter((e) => e.name === "hit")).toHaveLength(2);
  });

  it("rejects a repeated, friendly or ungranted extra target before payment", () => {
    const game = FabTestEngine.start(
      {
        hero: azalea,
        weapon1: [deathDealer],
        hand: [snatchRed],
        arsenal: [barbedBarrageRed],
        resourcePoints: 4,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, arena: [kyloria], hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Azalea = game.as(azalea);
    const Dash = game.as(dash);
    const ally = Dash.findCardInZone("arena", kyloria);
    for (const additionalTarget of [Dash.id, Azalea.id]) {
      expect(
        Azalea.expectFailure({
          move: "begin-play",
          payload: {
            from: "arsenal",
            instanceId: Azalea.findCardInZone("arsenal", barbedBarrageRed),
            target: Dash.id,
            additionalTarget,
          },
        }).errorCode,
      ).toBe("illegal_attack_target");
    }
    expect(
      Azalea.expectFailure({
        move: "begin-play",
        payload: {
          from: "hand",
          instanceId: Azalea.findCardInZone("hand", snatchRed),
          target: Dash.id,
          additionalTarget: ally,
        },
      }).errorCode,
    ).toBe("illegal_attack_target");
    expectFabPlayer(Azalea).toHaveResourceCount(4);
    expectFabCard(Azalea, barbedBarrageRed).toBeIn("arsenal");
    expectFabCard(Azalea, snatchRed).toBeIn("hand");
  });
});
