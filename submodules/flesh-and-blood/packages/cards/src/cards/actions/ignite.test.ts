import { describe, it } from "vitest";
import {
  expectCombat,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { fai } from "../heroes/fai.ts";
import { brutalAssaultBlue } from "./brutal-assault.ts";
import { searingEmberblade } from "../weapons/searing-emberblade.ts";
import { cinderskinDevotionYellow } from "./cinderskin-devotion.ts";
import { igniteRed } from "./ignite.ts";

/**
 * Ignite (HNT058) — Draconic Ninja Action - Attack, cost 0, 2{p}/2{d}, go again.
 *
 * Printed: When this attacks, the next Draconic card you play or activate this
 * combat chain costs {r} less.
 */

describe("Ignite (HNT058) AAA", () => {
  it("happy: the next Draconic card this chain costs {r} less", () => {
    const game = FabTestEngine.start(
      {
        hero: fai,
        hand: [igniteRed, cinderskinDevotionYellow],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Fai = game.as(fai);

    Fai.playAttack(igniteRed, { stopAt: "on-attack" });
    game.advanceUntil({ stopAt: "defend", ordering: "listed" });
    expectCombat(game).toHaveKeyword("go-again");
    game.advanceCombatTo("resolution");
    Fai.playAttack(cinderskinDevotionYellow, { stopAt: "on-attack" });
    game.advanceUntil({ stopAt: "defend", ordering: "listed" });

    expectCombat(game).toHaveAttackPower(3);
    expectFabPlayer(Fai).toHaveResourceCount(0);
  });

  it("charges the full two for a Generic attack, leaving the discount for a Draconic card", () => {
    const game = FabTestEngine.start(
      {
        hero: fai,
        hand: [igniteRed, brutalAssaultBlue, cinderskinDevotionYellow],
        resourcePoints: 2,
        actionPoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Fai = game.as(fai);
    Fai.playAttack(igniteRed);
    game.advanceCombatTo("resolution");
    Fai.playAttack(brutalAssaultBlue);
    expectFabPlayer(Fai).toHaveResourceCount(0);
    game.advanceCombatTo("resolution");
    Fai.playAttack(cinderskinDevotionYellow);
    expectCombat(game).toHaveAttackPower(3);
  });

  it.each([true, false])(
    "shares the one discount between plays and activations, weapon first = %s",
    (weaponFirst) => {
      const game = FabTestEngine.start(
        {
          hero: fai,
          hand: [igniteRed, cinderskinDevotionYellow],
          weapon1: [searingEmberblade],
          actionPoints: 2,
          resourcePoints: 3,
          deck: 6,
        },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Fai = game.as(fai);
      Fai.playAttack(igniteRed);
      game.advanceCombatTo("resolution");
      if (weaponFirst) Fai.activateAttack(searingEmberblade);
      else Fai.playAttack(cinderskinDevotionYellow);
      game.advanceCombatTo("defend");
      expectFabPlayer(Fai).toHaveResourceCount(weaponFirst ? 2 : 3);
      game.advanceCombatTo("resolution");
      if (weaponFirst) Fai.playAttack(cinderskinDevotionYellow);
      else Fai.activateAttack(searingEmberblade);
      game.advanceCombatTo("defend");
      expectFabPlayer(Fai).toHaveResourceCount(1);
    },
  );

  it("does not grant a discount on the next combat chain", () => {
    const game = FabTestEngine.start(
      {
        hero: fai,
        hand: [igniteRed],
        weapon1: [searingEmberblade],
        actionPoints: 1,
        resourcePoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Fai = game.as(fai);
    Fai.playAttack(igniteRed);
    game.closeCombat();
    Fai.activateAttack(searingEmberblade);
    game.advanceCombatTo("defend");
    expectFabPlayer(Fai).toHaveResourceCount(0);
  });

  it("timing: go again refunds AP on this link", () => {
    const game = FabTestEngine.start(
      {
        hero: fai,
        hand: [igniteRed],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Fai = game.as(fai);

    Fai.playAttack(igniteRed, { stopAt: "on-attack" });
    game.advanceUntil({ stopAt: "defend", ordering: "listed" });
    expectCombat(game).toHaveAttackPower(2);
    game.closeCombat({ optionals: "decline" });
    expectFabPlayer(Fai).toHaveAP(1);
  });
});
