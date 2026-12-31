import { describe, it } from "vitest";
import {
  FabTestEngine,
  FAB_MANUAL_HARNESS,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dropDeadBodice } from "./drop-dead-bodice.ts";
import { malice } from "../heroes/malice.ts";
import { dash } from "../heroes/dash.ts";
import { clamberingCorpsesBlue } from "../actions/clambering-corpses.ts";
import { restlessClericRed } from "../actions/restless-cleric.ts";

describe("Drop Dead Bodice", () => {
  it("gains a resource for the discarded Zombie and ignores the non-Zombie attack", () => {
    const game = FabTestEngine.start(
      {
        hero: malice,
        chest: [dropDeadBodice],
        hand: [clamberingCorpsesBlue, restlessClericRed],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Malice = game.as(malice);
    Malice.activate(dropDeadBodice);
    game.untilIdle();
    expectFabCard(Malice, dropDeadBodice).toBeIn("graveyard");
    expectFabPlayer(Malice).toHaveResourceCount(0);
    Malice.playAttack(clamberingCorpsesBlue, { optionals: "accept", entityTargets: "maximum" });
    expectFabCard(Malice, restlessClericRed).toBeIn("graveyard");
    expectFabPlayer(Malice).toHaveResourceCount(1);
    game.closeCombat();
    expectFabPlayer(Malice).toHaveResourceCount(1);
  });
  it("does not grant a resource for declining the Zombie discard", () => {
    const game = FabTestEngine.start(
      {
        hero: malice,
        chest: [dropDeadBodice],
        hand: [clamberingCorpsesBlue, restlessClericRed],
        resourcePoints: 0,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Malice = game.as(malice);
    Malice.activate(dropDeadBodice);
    game.untilIdle();
    Malice.playAttack(clamberingCorpsesBlue, { optionals: "decline" });
    game.closeCombat();
    expectFabCard(Malice, restlessClericRed).toBeIn("hand");
    expectFabPlayer(Malice).toHaveResourceCount(0);
  });
});
