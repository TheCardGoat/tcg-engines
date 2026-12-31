import { describe, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { arakni } from "../heroes/arakni.ts";
import { gravyBones } from "../heroes/gravy-bones.ts";
import { barnacleYellow } from "./barnacle.ts";
import { sawbonesDockHandYellow } from "./sawbones-dock-hand.ts";
import { kyloria } from "../allies/kyloria.ts";
import { yendurai } from "../allies/yendurai.ts";
import { dromaiAshArtist } from "../heroes/dromai-ash-artist.ts";
import { unmakeTheUnderlingsBlue } from "./unmake-the-underlings.ts";

describe("Unmake the Underlings (OMN228) AAA", () => {
  it("happy: attacking a hero with an ally in their graveyard turns that ally face-down", () => {
    const game = FabTestEngine.start(
      { hero: arakni, hand: [unmakeTheUnderlingsBlue], actionPoints: 1, deck: 6 },
      { hero: gravyBones, graveyard: [kyloria], life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );

    game.as(arakni).playAttack(unmakeTheUnderlingsBlue);
    game.advanceUntil({ stopAt: "defend", entityTargets: "minimum" });
    game.closeCombat({ entityTargets: "minimum" });

    expectFabCard(game.as(gravyBones), kyloria).toBeIn("graveyard").toBeFaceDown();
    expectFabPlayer(game.as(gravyBones)).toHaveLife(19);
  });

  it("boundary: with no ally in the defending graveyard this still deals 1", () => {
    const game = FabTestEngine.start(
      { hero: arakni, hand: [unmakeTheUnderlingsBlue], actionPoints: 1, deck: 6 },
      { hero: gravyBones, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );

    game.as(arakni).playAttack(unmakeTheUnderlingsBlue);
    game.closeCombat();

    expectFabPlayer(game.as(gravyBones)).toHaveLife(19);
  });

  it("timing: hitting an ally destroys that ally", () => {
    const game = FabTestEngine.start(
      { hero: arakni, hand: [unmakeTheUnderlingsBlue], actionPoints: 1, deck: 6 },
      {
        hero: gravyBones,
        arena: [sawbonesDockHandYellow, barnacleYellow],
        life: 20,
        hand: [],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );

    const allyId = game.as(gravyBones).findCardInZone("arena", barnacleYellow);
    game.as(arakni).playAttack(unmakeTheUnderlingsBlue, { target: allyId });
    game.closeCombat();
    expectFabCard(game.as(gravyBones), barnacleYellow).toBeIn("graveyard").toBeFaceDown(); // Watery Grave
    expectFabCard(game.as(gravyBones), sawbonesDockHandYellow).toBeIn("arena");
    expectFabPlayer(game.as(gravyBones)).toHaveLife(20);
  });

  it("does not destroy an ally if its endurance prevents the entire hit", () => {
    const game = FabTestEngine.start(
      { hero: arakni, hand: [unmakeTheUnderlingsBlue], actionPoints: 1, deck: 6 },
      {
        hero: dromaiAshArtist,
        arena: [{ card: yendurai, state: { namedCounters: { endurance: 1 } } }],
        life: 20,
        hand: [],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const defender = game.as(dromaiAshArtist);
    game
      .as(arakni)
      .playAttack(unmakeTheUnderlingsBlue, { target: defender.findCardInZone("arena", yendurai) });
    game.closeCombat();
    expectFabCard(defender, yendurai).toBeIn("arena").toHaveCounters(0, "endurance");
  });
});
