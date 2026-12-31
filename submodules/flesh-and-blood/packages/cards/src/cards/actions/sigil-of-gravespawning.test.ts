import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { viserai } from "../heroes/viserai.ts";
import { channelMountHeroicRed } from "./channel-mount-heroic.ts";
import { strengthOfSequoiaRed } from "./strength-of-sequoia.ts";
import { lightningSurgeRed } from "./lightning-surge.ts";
import { pulseOfCandleholdYellow } from "./pulse-of-candlehold.ts";
import { sigilOfSilphidaeBlue } from "./sigil-of-silphidae.ts";
import { sigilOfSolitudeBlue } from "./sigil-of-solitude.ts";
import { sigilOfGravespawningBlue } from "./sigil-of-gravespawning.ts";

describe("Sigil of Gravespawning (PEN098) AAA", () => {
  it("happy: playing this refunds the action point from go again", () => {
    const game = FabTestEngine.start(
      {
        hero: viserai,
        hand: [sigilOfGravespawningBlue],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Viserai = game.as(viserai);

    Viserai.play(sigilOfGravespawningBlue);
    game.untilIdle();

    expectFabCard(Viserai, sigilOfGravespawningBlue).toBeIn("arena");
    expectFabPlayer(Viserai).toHaveAP(1);
  });

  it("boundary: at the beginning of your action phase, destroy this", () => {
    const game = FabTestEngine.start(
      {
        hero: viserai,
        arena: [sigilOfGravespawningBlue],
        hand: [],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Viserai = game.as(viserai);

    Viserai.endTurn();
    game.untilIdle();
    game.as(dash).endTurn();
    game.untilIdle();

    expectFabCard(Viserai, sigilOfGravespawningBlue).toBeIn("graveyard");
  });

  it.each([
    { second: strengthOfSequoiaRed, pings: 2 },
    { second: lightningSurgeRed, pings: 1 },
  ])("triggers $pings times when Pulse puts two cards back on the deck", ({ second, pings }) => {
    const game = FabTestEngine.start(
      {
        hero: viserai,
        arena: [sigilOfGravespawningBlue],
        hand: [pulseOfCandleholdYellow],
        graveyard: [channelMountHeroicRed, second],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Viserai = game.as(viserai);
    const Dash = game.as(dash);
    Viserai.exec({
      move: "begin-play",
      payload: { instanceId: Viserai.findCardInZone("hand", pulseOfCandleholdYellow) },
    });
    Viserai.target(channelMountHeroicRed, second);
    for (let i = 0; i < pings; i++) {
      game.untilIdle({ ordering: "listed", entityTargets: "pause" });
      Viserai.targetRequired(Dash);
    }
    game.untilIdle({ ordering: "listed" });
    expect(Viserai.zone("deck").slice(-2).sort()).toEqual(
      [channelMountHeroicRed.canonicalId, second.canonicalId].sort(),
    );
    expectFabPlayer(Dash).toHaveLife(20 - pings);
  });

  it.each([true, false])(
    "watches only its controller's graveyard (same controller: %s)",
    (sameController) => {
      const game = FabTestEngine.start(
        {
          hero: viserai,
          arena: sameController ? [sigilOfGravespawningBlue] : [],
          graveyard: [sigilOfSolitudeBlue],
          hand: [sigilOfSilphidaeBlue],
          actionPoints: 1,
          deck: 6,
        },
        {
          hero: dash,
          arena: sameController ? [] : [sigilOfGravespawningBlue],
          life: 20,
          hand: [],
          deck: 6,
        },
        FAB_MANUAL_HARNESS,
      );
      const Viserai = game.as(viserai);
      const Dash = game.as(dash);
      Viserai.play(sigilOfSilphidaeBlue);
      game.advanceToDecision(Viserai, "entity-target");
      Viserai.targetRequired(Dash);
      game.advanceToDecision(Viserai, "boolean");
      Viserai.accept();
      game.untilIdle({ entityTargets: "pause" });
      if (sameController) Viserai.targetRequired(Dash);
      game.untilIdle();
      expectFabCard(Viserai, sigilOfSolitudeBlue).toBeBanished();
      expectFabPlayer(Dash).toHaveLife(sameController ? 18 : 19);
    },
  );
});
