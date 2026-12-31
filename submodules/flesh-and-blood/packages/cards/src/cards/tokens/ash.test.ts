import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dromai } from "../heroes/dromai.ts";
import { dash } from "../heroes/dash.ts";
import { nimblismRed } from "../actions/nimblism.ts";
import { snatchRed } from "../actions/snatch.ts";
import { tomeOfFyendalYellow } from "../actions/tome-of-fyendal.ts";
import { sigilOfBrillianceYellow } from "../instants/sigil-of-brilliance.ts";
import {
  createFabMatchContext,
  restoreFabMatchSnapshot,
  serializeFabMatchSnapshot,
} from "@tcg/flesh-and-blood-engine/runtime";
import { rakeTheEmbersBlue } from "../actions/rake-the-embers.ts";

/**
 * Ash (DRO002) — Draconic Illusionist Token - Ash.
 * Printed: "Material - While this is under a permanent, that permanent gets
 * phantasm."
 *
 * Use Rake the Embers for both the creation and the transform.
 */
describe("Ash (DRO002) AAA", () => {
  it("remains under the new Ashwing and grants phantasm after a save and reload", () => {
    const game = FabTestEngine.start(
      { hero: dromai, hand: [rakeTheEmbersBlue], resourcePoints: 1, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    game.as(dromai).play(rakeTheEmbersBlue);
    game.helpers.resolveUntilIdle({ optionalBoolean: false, entityTargets: "maximum" });
    const state = game.getState();
    const restored = FabTestEngine.fromState(
      restoreFabMatchSnapshot(
        serializeFabMatchSnapshot(state),
        createFabMatchContext(state.cardDefinitions, state.publicCardIdentities),
      ),
    );
    for (const match of [game, restored]) {
      const Dromai = match.as(dromai);
      const wing = Dromai.cardIn("arena", "token:aether-ashwing");
      const materials = match.getState().containers.subcardsByHostId[wing.instanceId] ?? [];
      expect(materials).toHaveLength(1);
      expect(match.getState().objects[materials[0]!]?.canonicalId).toBe("token:ash");
      expectFabCard(Dromai, wing).toHaveKeyword("phantasm");
      expectFabCard(Dromai, wing).toHaveKeyword("arcane-barrier");
    }
  });

  it("removes both the created Ash and its host after lethal damage", () => {
    const game = FabTestEngine.start(
      { hero: dromai, hand: [rakeTheEmbersBlue], resourcePoints: 1, deck: 6 },
      { hero: dash, hand: [snatchRed], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dromai = game.as(dromai);
    Dromai.play(rakeTheEmbersBlue);
    game.helpers.resolveUntilIdle({ optionalBoolean: false, entityTargets: "maximum" });
    const wing = Dromai.cardIn("arena", "token:aether-ashwing");
    const material = game.getState().containers.subcardsByHostId[wing.instanceId]?.[0];
    expect(material).toBeDefined();
    Dromai.endTurn();
    game.helpers.resolveUntilIdle();
    game.as(dash).attackWith(snatchRed, { target: wing.instanceId });
    game.closeCombat();
    game.helpers.resolveUntilIdle();
    const after = game.getState();
    expect(after.containers.subcardsByHostId[wing.instanceId]).toBeUndefined();
    expect(after.objects[wing.instanceId]).toBeUndefined();
    expect(after.objects[material!]).toBeUndefined();
    expectFabPlayer(Dromai).toHaveLife(20);
  });

  it("boundary: without an Ash under it, the same permanent has no phantasm", () => {
    const game = FabTestEngine.start(
      {
        hero: dromai,
        arena: [sigilOfBrillianceYellow],
        hand: [nimblismRed],
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dromai = game.as(dromai);

    Dromai.play(nimblismRed);
    game.helpers.untilIdle();

    expectFabCard(Dromai, sigilOfBrillianceYellow).notToHaveKeyword("phantasm");
    expectFabPlayer(Dromai).toHaveTokenCount("ash", 0);
  });

  it("timing: Dromai pitching a red card creates an Ash token the Material can ride on", () => {
    const game = FabTestEngine.start(
      {
        hero: dromai,
        arena: [sigilOfBrillianceYellow],
        hand: [tomeOfFyendalYellow, snatchRed],
        resourcePoints: 0,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dromai = game.as(dromai);

    Dromai.play(tomeOfFyendalYellow, { pitch: [snatchRed] });
    game.passBoth();

    expectFabPlayer(Dromai).toHaveTokenCount("ash", 1);
  });
});
