/**
 * GENERATED AAA PLAN — do not mark complete without production proof.
 * Behavior: keyword:protect
 * Representative card: packages/cards/src/cards/blocks/chivalry.ts
 * Canonical id: WtQz7cpTHPLGqtFLFJwjj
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
import { bravo, cintariSellsword, dash, nimblismBlue, snatchRed } from "../../../fixtures.ts";
import { bastionOfDuty } from "../../../../../../cards/src/cards/equipment/bastion-of-duty.ts";

describe("keyword: protect", () => {
  it("Protect cannot defend an attacked ally (CR 8.3.31)", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [snatchRed], deck: 4 },
      {
        hero: dash,
        life: 20,
        weapon2: [bastionOfDuty],
        arena: [cintariSellsword],
        deck: 4,
      },
      // Walks priority/pitch timing by hand - opt out of the smart defaults.
      { autoPassPriority: false, autoPitch: false, pitchStack: "manual" },
    );
    const Dash = game.as(dash);
    const allyId = Dash.findCardInZone("arena", cintariSellsword);
    const eqId = Dash.findCardInZone("weapon2", bastionOfDuty);

    // Target the ally (not the hero).
    game.as(bravo).play(snatchRed, { target: allyId });
    game.passBoth();
    game.passBoth();
    expect(game.combat()?.step).toBe("defend");

    const refusal = game
      .as(dash)
      .expectFailure({ move: "defend", payload: { instanceIds: [eqId] } });
    expect(refusal.errorCode).toBe("ally_target_no_defend");
    game.helpers.resolveRestOfCombat();
    expect(game.as(dash).zone("arena")).not.toContain(cintariSellsword.canonicalId);
    expect(game.committedEvents().filter((e) => e.name === "protect")).toHaveLength(0);
  });

  it("AAA — boundary: without protect, a normal hand card cannot defend an attacked ally", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [snatchRed], deck: 4 },
      {
        hero: dash,
        life: 20,
        hand: [nimblismBlue],
        arena: [cintariSellsword],
        deck: 4,
      },
      // Walks priority/pitch timing by hand - opt out of the smart defaults.
      { autoPassPriority: false, autoPitch: false, pitchStack: "manual" },
    );
    const allyId = game.as(dash).findCardInZone("arena", cintariSellsword);
    game.as(bravo).play(snatchRed, { target: allyId });
    game.passBoth();
    game.passBoth();

    const rejection = game.as(dash).expectFailure({
      move: "defend",
      payload: { instanceIds: [game.as(dash).findCardInZone("hand", nimblismBlue)] },
    });
    expect(rejection.errorCode).toBe("ally_target_no_defend");
  });
});
