import { describe, expect, it } from "vitest";
import {
  createFabMatchContext,
  restoreFabMatchSnapshot,
  serializeFabMatchSnapshot,
} from "@tcg/flesh-and-blood-engine/runtime";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { bravo } from "../heroes/bravo.ts";
import { nimbleStrikeRed } from "./nimble-strike.ts";
import { nimblismBlue } from "./nimblism.ts";
import { snatchRed } from "./snatch.ts";
import { ragingOnslaughtRed } from "./raging-onslaught.ts";
import { debilitateRed } from "./debilitate.ts";
import { disableRed } from "./disable.ts";
import { brutalAssaultBlue } from "./brutal-assault.ts";
import { vestigeOfSol } from "../equipment/vestige-of-sol.ts";
import { blessingOfAegisYellow } from "./blessing-of-aegis.ts";
import { crossTheLineRed } from "./cross-the-line.ts";
import { talismanOfRecompenseYellow } from "./talisman-of-recompense.ts";

describe("Talisman of Recompense (EVR191) AAA", () => {
  it("one red card is enough to start and pay for a three-resource attack", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        arena: [talismanOfRecompenseYellow],
        hand: [snatchRed, ragingOnslaughtRed],
        resourcePoints: 0,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.must.pitch(snatchRed).playAttack(ragingOnslaughtRed);
    game.helpers.resolveUntilIdle();
    expectFabCard(Bravo, snatchRed).toBeIn("pitch");
    expectFabCard(Bravo, talismanOfRecompenseYellow).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveResourceCount(0);
    expectFabPlayer(game.as(dash)).toHaveLife(13);
  });

  it("only the first of two red pitches gets the extra two resources", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        arena: [talismanOfRecompenseYellow],
        hand: [snatchRed, nimbleStrikeRed, debilitateRed],
        resourcePoints: 0,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    Bravo.must.pitch(nimbleStrikeRed, snatchRed).playAttack(debilitateRed);
    game.helpers.resolveUntilIdle();
    expectFabCard(Bravo, nimbleStrikeRed).toBeIn("pitch");
    expectFabCard(Bravo, snatchRed).toBeIn("pitch");
    expectFabCard(Bravo, talismanOfRecompenseYellow).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveResourceCount(0);
    expectFabPlayer(game.as(dash)).toHaveLife(12);
  });

  it("one Talisman and two red cards cannot fund a five-resource attack", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        arena: [talismanOfRecompenseYellow],
        hand: [snatchRed, nimbleStrikeRed, disableRed],
        resourcePoints: 0,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    expect(() => Bravo.must.pitch(snatchRed, nimbleStrikeRed).playAttack(disableRed)).toThrow(
      /resource cost cannot be paid/i,
    );
    expectFabCard(Bravo, talismanOfRecompenseYellow).toBeIn("arena");
    expectFabCard(Bravo, disableRed).toBeIn("hand");
    expect(Bravo.zone("pitch")).toHaveLength(0);
  });

  it.each([
    { first: "Talisman of Recompense", remaining: 2, consumed: true },
    { first: "Vestige of Sol", remaining: 0, consumed: false },
  ])("applying $first first rechecks the exact-one condition", ({ first, remaining, consumed }) => {
    const game = FabTestEngine.start(
      { hero: dash, hand: [], deck: 6 },
      {
        hero: bravo,
        chest: [vestigeOfSol],
        arena: [blessingOfAegisYellow, talismanOfRecompenseYellow],
        hand: [crossTheLineRed, brutalAssaultBlue],
        resourcePoints: 0,
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);
    game.as(dash).endTurn();
    game.helpers.resolveUntilIdle({ entityTargets: "minimum" });
    game.playInstance(
      Bravo.id,
      Bravo.ref(brutalAssaultBlue).instanceId,
      {
        pitch: crossTheLineRed,
        target: game.as(dash).id,
      },
      "explicit",
    );
    expectFabCard(Bravo, brutalAssaultBlue).toBeIn("hand");
    expectFabCard(Bravo, crossTheLineRed).toBeIn("hand");
    expectFabCard(Bravo, talismanOfRecompenseYellow).toBeIn("arena");
    const order = Bravo.expectDecision("ordering");
    expect(order.entries).toHaveLength(2);
    const sorted = [...order.entries].sort(
      (a, b) =>
        Number(b.label.toLowerCase().startsWith(first.toLowerCase())) -
        Number(a.label.toLowerCase().startsWith(first.toLowerCase())),
    );
    expect(sorted[0]?.label.toLowerCase()).toContain(first.toLowerCase());
    const state = game.getState();
    const restored = FabTestEngine.fromState(
      restoreFabMatchSnapshot(
        serializeFabMatchSnapshot(state),
        createFabMatchContext(state.cardDefinitions, state.publicCardIdentities),
      ),
    );
    for (const match of [game, restored]) {
      const payer = match.as(bravo);
      expect(payer.expectDecision("ordering").entries).toEqual(order.entries);
      match.answerDecision(payer.id, {
        kind: "ordering",
        orderedIds: sorted.map((entry) => entry.id),
      });
      match.helpers.resolveUntilIdle();
      expectFabCard(payer, crossTheLineRed).toBeIn("pitch");
      expectFabCard(payer, talismanOfRecompenseYellow).toBeIn(consumed ? "graveyard" : "arena");
      expectFabPlayer(payer).toHaveResourceCount(remaining);
      expectFabPlayer(match.as(dash)).toHaveLife(16);
    }
  });

  it("happy: pitching exactly 1{r} destroys this and yields 3{r} before the spend", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        arena: [talismanOfRecompenseYellow],
        hand: [nimbleStrikeRed, snatchRed],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.play(nimbleStrikeRed, { pitch: snatchRed });
    game.helpers.resolveUntilIdle();

    expectFabCard(Bravo, talismanOfRecompenseYellow).toBeIn("graveyard");
    expectFabPlayer(Bravo).toHaveResourceCount(2);
  });

  it("boundary: pitching a blue (3{r}) does not destroy this", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        arena: [talismanOfRecompenseYellow],
        hand: [nimbleStrikeRed, nimblismBlue],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.play(nimbleStrikeRed, { pitch: nimblismBlue });
    game.helpers.resolveUntilIdle();

    expectFabCard(Bravo, talismanOfRecompenseYellow).toBeIn("arena");
    expectFabPlayer(Bravo).toHaveResourceCount(2);
  });

  it("timing: a second exact-1{r} pitch after destroy is unreplaced", () => {
    const game = FabTestEngine.start(
      {
        hero: bravo,
        arena: [talismanOfRecompenseYellow],
        hand: [nimbleStrikeRed, snatchRed, nimbleStrikeRed, snatchRed],
        resourcePoints: 0,
        actionPoints: 2,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Bravo = game.as(bravo);

    Bravo.play(nimbleStrikeRed, { pitch: snatchRed });
    game.helpers.resolveUntilIdle();
    expectFabCard(Bravo, talismanOfRecompenseYellow).toBeIn("graveyard");

    Bravo.play(nimbleStrikeRed, { pitch: snatchRed });
    game.helpers.resolveUntilIdle();

    expectFabCard(Bravo, talismanOfRecompenseYellow).toBeIn("graveyard");
  });
});
