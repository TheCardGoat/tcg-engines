import { describe, expect, it } from "vitest";
import {
  expectCombat,
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { loadFleshAndBloodStructuredCards } from "../../runtime-registry.ts";
import { dash } from "../heroes/dash.ts";
import { figmentOfEruditionYellow } from "../instants/figment-of-erudition.ts";
import { prismAwakenerOfSol } from "../heroes/prism-awakener-of-sol.ts";
import { angelicAttendantYellow } from "./angelic-attendant.ts";

/**
 * Angelic Attendant (SUP265) — Light Illusionist Action.
 *
 * Printed: "Awaken target figment you control.\nPut this into your soul.\nGo
 * again"
 *
 * CR 8.5.43 makes the back face active on the same physical card.
 */

describe("Angelic Attendant (SUP265) AAA", () => {
  it("happy: playing this with a figment controlled puts it into your soul and refunds the action point", () => {
    const game = FabTestEngine.start(
      {
        hero: prismAwakenerOfSol,
        arena: [figmentOfEruditionYellow],
        hand: [angelicAttendantYellow],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prismAwakenerOfSol);

    Prism.play(angelicAttendantYellow);
    game.passBoth();

    expectFabCard(Prism, angelicAttendantYellow).toBeIn("soul");
    // go again refunds the spent action point (1 → 0 → 1).
    expectFabPlayer(Prism).toHaveAP(1);
  });

  it("boundary: the awaken target requires a controlled figment — with none the play is rejected", () => {
    const game = FabTestEngine.start(
      {
        hero: prismAwakenerOfSol,
        hand: [angelicAttendantYellow],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Prism = game.as(prismAwakenerOfSol);

    expect(() => Prism.play(angelicAttendantYellow)).toThrow();
    expectFabCard(Prism, angelicAttendantYellow).toBeIn("hand");
  });

  it("awakens Figment of Erudition as Suraya, whose attack can spend the Attendant from soul", async () => {
    const id = figmentOfEruditionYellow.canonicalId;
    const physical = (await loadFleshAndBloodStructuredCards([id])).get(id);
    if (!physical || physical.layout.kind !== "flip")
      throw new Error("Missing Figment of Erudition pair");
    const game = FabTestEngine.start(
      {
        hero: prismAwakenerOfSol,
        arena: [physical],
        hand: [angelicAttendantYellow],
        resourcePoints: 2,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const actor = game.as(prismAwakenerOfSol);
    const ref = actor.findCardInZone("arena", physical);
    actor.play(angelicAttendantYellow);
    game.passBoth();
    expect(game.getState().objects[ref]?.activeFace).toMatchObject({
      family: "flip",
      activeFaceIds: [physical.layout.back.faceId],
    });
    expectFabCard(actor, angelicAttendantYellow).toBeIn("soul");
    actor.activateAttack(physical, { optionals: "accept", entityTargets: "minimum" });
    expectCombat(game).toHaveAttackPower(4);
    expectFabCard(actor, angelicAttendantYellow).toBeBanished();
    expectFabPlayer(actor).toHaveHandCount(2);
  });
});
