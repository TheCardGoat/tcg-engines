import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { solitaryCompanionBlue } from "./solitary-companion.ts";
import { weaveEarthRed } from "./weave-earth.ts";
import { forgedForWarYellow } from "./forged-for-war.ts";
import { channelTheTranquilDomainYellow } from "./channel-the-tranquil-domain.ts";

/** CR 5.1 and 5.3. The trigger must target an aura other than its source. */
describe("Channel the Tranquil Domain (SUP263) AAA", () => {
  it("happy: entering the arena moves another aura to the bottom of its owner's deck", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        arena: [forgedForWarYellow],
        hand: [channelTheTranquilDomainYellow],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.play(channelTheTranquilDomainYellow);
    game.helpers.resolveUntilIdle({
      entityTargetCanonicalId: forgedForWarYellow.canonicalId,
    });

    expectFabCard(Bravo, channelTheTranquilDomainYellow).toBeIn("arena");
    // Forged for War (owned by bravo) now sits on the bottom of his deck.
    expect(Bravo.zone("deck")[0]).toBe(forgedForWarYellow.canonicalId);
    expect(Bravo.zone("arena")).not.toContain(forgedForWarYellow.canonicalId);
    // go again refunds the spent action point.
    expectFabPlayer(Bravo).toHaveAP(1);
  });

  it("with no other aura, the Channel stays in play", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        hand: [channelTheTranquilDomainYellow],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.play(channelTheTranquilDomainYellow);
    game.helpers.resolveUntilIdle({ entityTargets: "minimum" });

    expectFabCard(Bravo, channelTheTranquilDomainYellow).toBeIn("arena");
    expect(Bravo.zone("deck")).not.toContain(channelTheTranquilDomainYellow.canonicalId);
  });

  it("another aura can belong to the opposing hero and goes to its owner's deck", () => {
    const game = FabTestEngine.start(
      { hero: bravo, hand: [channelTheTranquilDomainYellow], resourcePoints: 3, deck: 6 },
      { hero: dash, arena: [solitaryCompanionBlue], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    const Dash = game.as(dash);
    Bravo.play(channelTheTranquilDomainYellow);
    game.helpers.resolveUntilIdle({ entityTargets: "minimum" });
    expectFabCard(Bravo, channelTheTranquilDomainYellow).toBeIn("arena");
    expect(Dash.zone("deck")[0]).toBe(solitaryCompanionBlue.canonicalId);
  });

  it("timing: the start-of-action-phase leg moves another aura again on the next turn", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        // Solitary Companion is inert at action-phase start (upkeep-clean
        // auras like WTR046/UPR218 destroy themselves on the same event and
        // muddy the assertion).
        arena: [channelTheTranquilDomainYellow, solitaryCompanionBlue],
        pitch: [weaveEarthRed],
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    // Turn-1 end phase: flow counter 1, the Earth pitch escapes destruction.
    // The unless-escape offers an optional boolean, so drain with
    // optionalBoolean to accept the Channel Earth payment.
    Bravo.endTurn();
    game.helpers.resolveUntilIdle({ ordering: "listed", optionalBoolean: true });
    expectFabCard(Bravo, channelTheTranquilDomainYellow).toBeIn("arena");
    expectFabCard(Bravo, channelTheTranquilDomainYellow).toHaveCounters(1, "flow");
    expect(Bravo.zone("deck")[0]).toBe(weaveEarthRed.canonicalId);

    // Dash's end turn rolls into Bravo's turn-2 action phase, where the
    // start-phase leg fires again and asks for another target aura.
    game.as(dash).endTurn();
    game.helpers.resolveUntilIdle({
      entityTargetCanonicalId: solitaryCompanionBlue.canonicalId,
      optionalBoolean: true,
      ordering: "listed",
    });
    expect(Bravo.zone("deck")[0]).toBe(solitaryCompanionBlue.canonicalId);
    expect(Bravo.zone("arena")).not.toContain(solitaryCompanionBlue.canonicalId);
  });

  it("timing: no Earth card in pitch at the end phase — the Channel destroys itself", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        arena: [channelTheTranquilDomainYellow],
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.endTurn();
    game.helpers.resolveUntilIdle({ ordering: "listed" });

    expectFabCard(Bravo, channelTheTranquilDomainYellow).toBeIn("graveyard");
    // The flow counter is not retained on the destroyed object (counters
    // clear on the zone move) — pinned so a future counter-preservation
    // change trips this suite deliberately.
    expectFabCard(Bravo, channelTheTranquilDomainYellow).toHaveCounters(0, "flow");
  });
});
