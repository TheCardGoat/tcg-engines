import { describe, it } from "vitest";
import {
  expectCombat,
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabPlayer,
  expectFabCard,
} from "@tcg/flesh-and-blood-engine/testing";
import { card01FirstCogwarden } from "./01-first-cogwarden.ts";
import { dash } from "../heroes/dash.ts";
import { whisperShotRed } from "../actions/whisper-shot.ts";
import { deathDealer } from "../weapons/death-dealer.ts";
import { zeroToSixtyRed } from "../actions/zero-to-sixty.ts";
import { snatchRed } from "../actions/snatch.ts";

describe("α-01, First Cogwarden (JDG093) AAA", () => {
  it.each([true, false])(
    "charges two counters only on an arrow just banished by a boost = %s",
    (fromBoost) => {
      const game = FabTestEngine.start(
        {
          hero: card01FirstCogwarden,
          hand: [zeroToSixtyRed],
          banished: fromBoost ? [] : [whisperShotRed],
          deck: 6,
          deckTop: [fromBoost ? whisperShotRed : snatchRed],
          resourcePoints: 1,
          actionPoints: 1,
        },
        { hero: dash, life: 20, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Cog = game.as(card01FirstCogwarden);
      Cog.playAttack(zeroToSixtyRed, { boost: true });
      game.closeCombat();
      Cog.activate(card01FirstCogwarden, {
        abilityId: card01FirstCogwarden.canonicalId + ":loadArrow",
      });
      game.untilIdle({ entityTargets: "maximum" });
      expectFabCard(Cog, card01FirstCogwarden).toBeTapped();
      expectFabPlayer(Cog).toHaveResourceCount(0);
      if (fromBoost)
        expectFabCard(Cog, whisperShotRed)
          .toBeIn("arsenal")
          .toBeFaceUp()
          .toHaveCounters(2)
          .toHavePower(6);
      else expectFabCard(Cog, whisperShotRed).toBeIn("banished").toHaveCounters(0);
    },
  );
  it.each([0, 1])(
    "grants go again only to an arrow with a +1 power counter, counters = %i",
    (powerCounters) => {
      const game = FabTestEngine.start(
        {
          hero: card01FirstCogwarden,
          hand: [],
          weapon1: [deathDealer],
          arsenal: [{ card: whisperShotRed, state: { powerCounterTotal: powerCounters } }],
          deck: 6,
          resourcePoints: 1,
          actionPoints: 1,
        },
        { hero: dash, life: 20, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Cog = game.as(card01FirstCogwarden);
      Cog.activate(card01FirstCogwarden, {
        abilityId: card01FirstCogwarden.canonicalId + ":quicken",
      });
      game.untilIdle();
      expectFabCard(Cog, whisperShotRed)
        .toHaveCounters(powerCounters)
        .toHavePower(4 + powerCounters);
      Cog.playAttack(whisperShotRed, { from: "arsenal" });
      if (powerCounters) expectCombat(game).toHaveKeyword("go-again");
      game.closeCombat();
      expectFabPlayer(Cog)
        .toHaveResourceCount(0)
        .toHaveAP(powerCounters ? 1 : 0);
      expectFabPlayer(game.as(dash)).toHaveLife(16 - powerCounters);
    },
  );
});
