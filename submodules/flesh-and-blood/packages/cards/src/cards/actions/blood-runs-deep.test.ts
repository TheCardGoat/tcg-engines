import { describe, expect, it } from "vitest";
import {
  expectCombat,
  expectFabCard,
  expectFabPlayer,
  expectFabUnplayable,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { fai } from "../heroes/fai.ts";
import { roninRenegadeRed } from "./ronin-renegade.ts";
import { cindra } from "../heroes/cindra.ts";
import { spectralShield } from "../tokens/spectral-shield.ts";
import { kunaiOfRetribution } from "../weapons/kunai-of-retribution.ts";
import { harmonizedKodachi } from "../weapons/harmonized-kodachi.ts";
import { zephyrNeedle } from "../weapons/zephyr-needle.ts";
import { headJabYellow } from "./head-jab.ts";
import { snatchRed } from "./snatch.ts";
import { whirlingMistBlossomYellow } from "./whirling-mist-blossom.ts";
import { maskOfMomentum } from "../equipment/mask-of-momentum.ts";
import { doubleCrossStrap } from "../equipment/double-cross-strap.ts";
import { stabWoundBlue } from "./stab-wound.ts";
import { saltTheWoundYellow } from "./salt-the-wound.ts";
import { bloodRunsDeepRed } from "./blood-runs-deep.ts";

/**
 * Blood Runs Deep (HNT057) — Draconic Ninja Action - Attack, cost 2, 2{p}/3{d}.
 *
 * Printed: This costs {r} less for each Draconic chain link you control.
 * When this attacks a hero, each dagger you control deals 1 damage to them
 * If damage is dealt this way, the dagger has hit. Destroy the daggers.
 */

describe("Blood Runs Deep (HNT057) AAA", () => {
  it("happy: one Draconic chain link reduces the cost so 1{r} pays this", () => {
    const game = FabTestEngine.start(
      {
        hero: fai,
        hand: [roninRenegadeRed, bloodRunsDeepRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Fai = game.as(fai);

    Fai.playAttack(roninRenegadeRed);
    game.advanceCombatTo("resolution");
    Fai.playAttack(bloodRunsDeepRed);
    game.advanceCombatTo("defend");
    expectFabPlayer(Fai).toHaveResourceCount(0);
    expectCombat(game).toHaveAttackPower(2);
    expectFabPlayer(game.as(dash)).toHaveLife(17);
  });

  it("boundary: with no Draconic links, 1{r} cannot pay the printed cost 2", () => {
    const game = FabTestEngine.start(
      {
        hero: fai,
        hand: [bloodRunsDeepRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Fai = game.as(fai);

    expectFabUnplayable(
      () => Fai.playAttack(bloodRunsDeepRed),
      /unpayable|cannot pay|couldn.t be played|cannot be paid|insufficient/i,
    );
    expectFabCard(Fai, bloodRunsDeepRed).toBeIn("hand");
  });

  it("timing: on-attack, a controlled dagger deals 1 then is destroyed", () => {
    const game = FabTestEngine.start(
      {
        hero: fai,
        hand: [bloodRunsDeepRed],
        weapon1: [kunaiOfRetribution],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Fai = game.as(fai);
    const Dash = game.as(dash);

    Fai.playAttack(bloodRunsDeepRed, { stopAt: "on-attack" });
    game.advanceUntil({ stopAt: "defend", ordering: "listed" });
    expectCombat(game).toHaveAttackPower(2);
    expectFabPlayer(Dash).toHaveLife(19);
    expectFabCard(Fai, kunaiOfRetribution).toBeIn("graveyard");
    expect(game.committedEvents().filter((e) => e.name === "hit")).toHaveLength(1);
  });

  it.each([false, true])(
    "orders both daggers, then destroys both after the last packet (prevent first=$0)",
    (prevent) => {
      const game = FabTestEngine.start(
        {
          hero: cindra,
          hand: [bloodRunsDeepRed],
          weapon1: [kunaiOfRetribution],
          weapon2: [harmonizedKodachi],
          actionPoints: 1,
          resourcePoints: 2,
          deck: 6,
        },
        {
          hero: fai,
          life: 20,
          marked: true,
          weapon1: [zephyrNeedle],
          arena: prevent ? [spectralShield] : [],
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Cindra = game.as(cindra);
      const Fai = game.as(fai);
      const first = Cindra.ref(harmonizedKodachi).instanceId;
      const second = Cindra.ref(kunaiOfRetribution).instanceId;
      Cindra.play(bloodRunsDeepRed, { target: Fai.id });
      const order = game.advanceToDecision(Cindra, "ordering");
      expect(order.entries.map((e) => e.id).sort()).toEqual([first, second].sort());
      game.answerDecision(Cindra.id, { kind: "ordering", orderedIds: [first, second] });
      game.advanceUntil({ stopAt: "defend", ordering: "listed" });
      expectFabPlayer(Fai).toHaveLife(prevent ? 19 : 18);
      expectFabPlayer(Fai).notToBeMarked();
      expectFabPlayer(Cindra).toHaveTokenCount("fealty", 1);
      expectFabCard(Cindra, kunaiOfRetribution).toBeIn("graveyard");
      expectFabCard(Cindra, harmonizedKodachi).toBeIn("graveyard");
      expectFabCard(Fai, zephyrNeedle).toBeIn("weapon1");
      const events = game.committedEvents();
      const hits = events.flatMap((e) => (e.name === "hit" ? [e.data.object.instanceId] : []));
      expect(hits).toEqual(prevent ? [second] : [first, second]);
      const lastHit = events.map((e) => e.name).lastIndexOf("hit");
      const firstDestruction = events.findIndex(
        (e) =>
          e.name === "destroy" &&
          e.affected.some((o) => o.instanceId === first || o.instanceId === second),
      );
      expect(firstDestruction).toBeGreaterThan(lastHit);
    },
  );

  it("destroys the dagger even when no damage gets through and the hero stays marked", () => {
    const game = FabTestEngine.start(
      {
        hero: cindra,
        hand: [bloodRunsDeepRed],
        weapon1: [kunaiOfRetribution],
        actionPoints: 1,
        resourcePoints: 2,
        deck: 6,
      },
      { hero: fai, life: 20, marked: true, arena: [spectralShield], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Cindra = game.as(cindra);
    const Fai = game.as(fai);
    Cindra.play(bloodRunsDeepRed, { target: Fai.id });
    game.advanceUntil({ stopAt: "defend", ordering: "listed" });
    expectFabCard(Cindra, kunaiOfRetribution).toBeIn("graveyard");
    expectFabPlayer(Fai).toHaveLife(20);
    expectFabPlayer(Fai).toBeMarked();
    expectFabPlayer(Cindra).toHaveTokenCount("fealty", 0);
    expect(game.committedEvents().filter((e) => e.name === "hit")).toHaveLength(0);
  });
});

// The Hunted release notes distinguish hits by a dagger from a hit by
// the attack. Both can contribute to one consecutive chain link.
describe("Blood Runs Deep — hit history", () => {
  function blockAfterDaggers(preventFirst = false) {
    const game = FabTestEngine.start(
      {
        hero: fai,
        hand: [bloodRunsDeepRed, stabWoundBlue, saltTheWoundYellow, whirlingMistBlossomYellow],
        weapon1: [harmonizedKodachi],
        weapon2: [kunaiOfRetribution],
        chest: [doubleCrossStrap],
        head: [maskOfMomentum],
        resourcePoints: 3,
        actionPoints: 2,
        deck: 8,
      },
      {
        hero: dash,
        hand: [snatchRed],
        life: 20,
        deck: 6,
        arena: preventFirst ? [spectralShield] : [],
      },
      FAB_MANUAL_HARNESS,
    );
    const Fai = game.as(fai);
    const Dash = game.as(dash);
    Fai.play(bloodRunsDeepRed, { target: Dash.id });
    game.advanceUntil({ stopAt: "defend", ordering: "listed" });
    Dash.defendWith(snatchRed);
    game.advanceUntil({ stopAt: "resolution", ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(preventFirst ? 19 : 18);
    return { game, Fai, Dash };
  }

  it.each([false, true])(
    "Stab Wound counts each dagger that dealt damage (one prevented=$0)",
    (prevent) => {
      const { game, Fai, Dash } = blockAfterDaggers(prevent);
      Fai.playAttack(stabWoundBlue);
      game.closeCombat({ ordering: "listed" });
      expectFabPlayer(Dash).toHaveLife(prevent ? 16 : 14);
    },
  );

  it("two dagger hits enable Double Cross Strap without an attack hitting", () => {
    const { game, Fai } = blockAfterDaggers();
    Fai.activate(doubleCrossStrap);
    game.untilIdle();
    expectFabCard(Fai, doubleCrossStrap).toBeIn("graveyard");
    expectFabPlayer(Fai).toHaveResourceCount(2);
  });

  it("the hit threshold resets when the chain closes", () => {
    const { game, Fai } = blockAfterDaggers();
    game.closeCombat({ ordering: "listed" });
    Fai.expectActivationRejected(doubleCrossStrap);
    expectFabCard(Fai, doubleCrossStrap).toBeIn("chest");
  });

  it("two dagger hits on one link add no attack power to Salt the Wound", () => {
    const { game, Fai } = blockAfterDaggers();
    Fai.playAttack(saltTheWoundYellow);
    game.advanceCombatTo("defend");
    expectCombat(game).toHaveAttackPower(2);
  });

  it("Whirling Mist Blossom draws two on the second link, Mask of Momentum does not draw a third", () => {
    const { game, Fai } = blockAfterDaggers();
    Fai.playAttack(whirlingMistBlossomYellow);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Fai).toHaveHandCount(4);
  });

  it("Mask of Momentum counts a blocked middle attack whose dagger hit on that link", () => {
    const game = FabTestEngine.start(
      {
        hero: fai,
        hand: [headJabYellow, bloodRunsDeepRed, headJabYellow],
        weapon1: [harmonizedKodachi],
        head: [maskOfMomentum],
        resourcePoints: 2,
        actionPoints: 3,
        deck: 8,
      },
      { hero: dash, hand: [snatchRed], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Fai = game.as(fai);
    const Dash = game.as(dash);
    Fai.playAttack(headJabYellow);
    game.advanceUntil({ stopAt: "resolution", ordering: "listed" });
    Fai.play(bloodRunsDeepRed, { target: Dash.id });
    game.advanceUntil({ stopAt: "defend", ordering: "listed" });
    Dash.defendWith(snatchRed);
    game.advanceUntil({ stopAt: "resolution", ordering: "listed" });
    expectFabPlayer(Dash).toHaveLife(17);
    Fai.playAttack(headJabYellow);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Fai).toHaveHandCount(1);
  });
});
