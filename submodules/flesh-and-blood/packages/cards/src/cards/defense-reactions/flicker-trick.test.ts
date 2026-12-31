import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { blindingBeamRed } from "../instants/blinding-beam.ts";
import { dromai } from "../heroes/dromai.ts";
import { ragingOnslaughtYellow } from "../actions/raging-onslaught.ts";
import { mindMeetsMightRed } from "../actions/mind-meets-might.ts";
import { snatchRed } from "../actions/snatch.ts";
import { flickerTrickRed } from "./flicker-trick.ts";

/**
 * Flicker Trick Red (DTD218) — Illusionist Defense Reaction, 5{d}.
 * CR 8.3.25 and 6.6.5c. Mirage triggers while defending a non-Illusionist
 * attack with 6 or more power. Damage only counts surviving public defenders.
 */

describe("Flicker Trick (DTD218) AAA", () => {
  it("a 6-power attack triggers Mirage before damage and leaves the full attack unblocked", () => {
    const game = FabTestEngine.start(
      {
        hero: dash,
        hand: [ragingOnslaughtYellow],
        resourcePoints: 3,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dromai, hand: [flickerTrickRed], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    const Dromai = game.as(dromai);

    Dash.attackWith(ragingOnslaughtYellow);
    game.advanceCombatTo("reaction");
    Dash.pass();
    Dromai.play(flickerTrickRed);
    game.passBoth();
    expectFabCard(Dromai, flickerTrickRed).toBeIn("combatChain");
    expectFabPlayer(Dromai).toHaveLife(20);
    game.passBoth();
    expectFabCard(Dromai, flickerTrickRed).toBeIn("graveyard");
    expectFabPlayer(Dromai).toHaveLife(20);

    game.helpers.resolveRestOfCombat();
    expectFabPlayer(Dromai).toHaveLife(14);
    expect(game.committedEvents().filter((e) => e.name === "destroy")).toHaveLength(1);
  });

  it("rechecks the power after Blinding Beam responds to Mirage", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [ragingOnslaughtYellow], resourcePoints: 3, actionPoints: 1, deck: 6 },
      { hero: dromai, hand: [flickerTrickRed, blindingBeamRed], resourcePoints: 1, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    const Dromai = game.as(dromai);
    Dash.playAttack(ragingOnslaughtYellow);
    game.toReaction("defender");
    Dromai.play(flickerTrickRed);
    game.passBoth();
    game.helpers.passPriorityTo(Dromai);
    Dromai.play(blindingBeamRed, {
      targetInstanceId: Dash.cardIn("combatChain", ragingOnslaughtYellow).instanceId,
    });
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Dromai).toHaveLife(20);
    expectFabCard(Dromai, flickerTrickRed).toBeIn("graveyard");
    expect(game.committedEvents().filter((e) => e.name === "destroy")).toHaveLength(0);
  });

  it("does not trigger against a seven-power Illusionist attack", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [mindMeetsMightRed], resourcePoints: 3, actionPoints: 1, deck: 6 },
      { hero: dromai, hand: [flickerTrickRed], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    const Dromai = game.as(dromai);
    Dash.playAttack(mindMeetsMightRed);
    game.toReaction("defender");
    Dromai.play(flickerTrickRed);
    game.closeCombat({ ordering: "listed" });
    expectFabPlayer(Dromai).toHaveLife(18);
    expect(game.committedEvents().filter((e) => e.name === "destroy")).toHaveLength(0);
  });

  it("boundary: a power-4 attack leaves Flicker Trick on the chain through the damage step", () => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [snatchRed], actionPoints: 1, deck: 6 },
      { hero: dromai, hand: [flickerTrickRed], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dash = game.as(dash);
    const Dromai = game.as(dromai);

    Dash.attackWith(snatchRed);
    game.advanceCombatTo("reaction");
    Dash.pass();
    Dromai.play(flickerTrickRed);
    game.passBoth();
    game.passBoth();
    // Below the 6-power Mirage threshold the card is not destroyed mid-link.
    expectFabCard(Dromai, flickerTrickRed).toBeIn("combatChain");
    expectFabPlayer(Dromai).toHaveLife(20);

    game.helpers.resolveRestOfCombat();
    expectFabCard(Dromai, flickerTrickRed).toBeIn("graveyard");
    expectFabPlayer(Dromai).toHaveLife(20); // 5{d} absorbs all 4{p}
  });
});
