/**
 * GENERATED AAA PLAN — do not mark complete without production proof.
 * Behavior: trigger:protect
 * Representative card: packages/cards/src/cards/heroes/reya-the-unyielding.ts
 * Canonical id: KnwNm8LC9DNpT8wMzDnFn
 *
 * Arrange: import the representative real card and establish a legal,
 * player-reachable match state with the required heroes, zones, resources,
 * targets, counters, and opponent responses.
 * Act: dispatch only production FabTestEngine moves (play, pitch, defend,
 * resolve prompts, pass priority, and end the relevant phase).
 * Assert: verify player-visible outcomes such as life, zones, AP/resources,
 * combat state, prompts, legality error codes, or game result. Include the
 * negative/boundary case and any timing or interaction case before completion.
 */
import { describe, expect, it } from "vitest";
import { FabTestEngine } from "../../../../testing/test-engine.ts";
import { bravo, snatchRed, cintariSellsword } from "../../../fixtures.ts";
import { reyaTheUnyielding } from "../../../../../../cards/src/cards/heroes/reya-the-unyielding.ts";
import { bastionOfDuty } from "../../../../../../cards/src/cards/equipment/bastion-of-duty.ts";

describe("trigger: protect", () => {
  it("Reya cannot protect an ally with Bastion of Duty", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [snatchRed], deck: 6 },
      {
        hero: reyaTheUnyielding,
        life: 21,
        weapon2: [bastionOfDuty],
        arena: [cintariSellsword],
        deck: 6,
      },
      // Walks priority/pitch timing by hand — opt out of the smart defaults.
      { autoPassPriority: false, autoPitch: false, pitchStack: "manual" },
    );
    const Bravo = game.as(bravo);
    const Reya = game.as(reyaTheUnyielding);
    const allyId = Reya.findCardInZone("arena", cintariSellsword);
    const eqId = Reya.findCardInZone("weapon2", bastionOfDuty);

    Bravo.attackWith(snatchRed, { target: allyId });
    const refusal = Reya.expectFailure({ move: "defend", payload: { instanceIds: [eqId] } });
    expect(refusal.errorCode).toBe("ally_target_no_defend");
    game.helpers.resolveRestOfCombat();
    expect(game.committedEvents().filter((e) => e.name === "protect")).toHaveLength(0);
    expect(Reya.zone("arena")).toHaveLength(0);
  });

  it("AAA boundary: protecting Reya herself creates no Gold", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [snatchRed], deck: 6 },
      {
        hero: reyaTheUnyielding,
        life: 21,
        weapon2: [bastionOfDuty],
        deck: 6,
      },
      // Walks priority/pitch timing by hand — opt out of the smart defaults.
      { autoPassPriority: false, autoPitch: false, pitchStack: "manual" },
    );
    const Reya = game.as(reyaTheUnyielding);
    const eqId = Reya.findCardInZone("weapon2", bastionOfDuty);
    const arenaBefore = Reya.zone("arena").length;

    game.as(bravo).attackWith(snatchRed);
    expect(game.combat()?.step).toBe("defend");
    Reya.exec({ move: "defend", payload: { instanceIds: [eqId] } });
    game.helpers.resolveRestOfCombat();

    expect(game.committedEvents().filter((e) => e.name === "protect")).toMatchObject([
      { data: { playerId: Reya.id, protectedPlayerId: Reya.id } },
    ]);
    expect(Reya.zone("arena").length).toBe(arenaBefore);
    expect(Reya.zone("arena").some((id) => /token:gold/i.test(id))).toBe(false);
  });
});
