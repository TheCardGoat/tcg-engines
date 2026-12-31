import { describe, expect, it } from "vitest";
import {
  FAB_MANUAL_HARNESS,
  FabTestEngine,
  expectFabCard,
  expectFabPlayer,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { vynnset } from "../heroes/vynnset.ts";

import { electrynMindmeldYellow } from "./electryn-mindmeld.ts";

import { sigilOfSolaceRed } from "../instants/sigil-of-solace.ts";
import { nimblismBlue } from "./nimblism.ts";
import { zapRed } from "./zap.ts";

describe("Electryn Mindmeld (OMN054)", () => {
  it.each([true, false])(
    "first hero damage can return an instant after earlier damage by another card (accept=$0)",
    (accept) => {
      const game = FabTestEngine.start(
        {
          hero: vynnset,
          hand: [zapRed, electrynMindmeldYellow],
          graveyard: [nimblismBlue, sigilOfSolaceRed],
          resourcePoints: 1,
          actionPoints: 2,
          deck: 6,
        },
        { hero: dash, hand: [], life: 20, deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Vynnset = game.as(vynnset);
      const Dash = game.as(dash);
      Vynnset.play(zapRed, { target: Dash.id });
      game.untilIdle();
      Vynnset.playAttack(electrynMindmeldYellow);
      game.closeCombat({
        optionals: accept ? "accept" : "decline",
        entityTargets: "minimum",
        ordering: "listed",
      });
      expectFabPlayer(Dash).toHaveLife(14);
      expectFabCard(Vynnset, nimblismBlue).toBeIn("graveyard");
      if (accept) expect(Vynnset.zone("deck")[0]).toBe(sigilOfSolaceRed.canonicalId);
      else expectFabCard(Vynnset, sigilOfSolaceRed).toBeIn("graveyard");
    },
  );

  it("does not return an action card when no instant is available", () => {
    const game = FabTestEngine.start(
      {
        hero: vynnset,
        hand: [electrynMindmeldYellow],
        graveyard: [nimblismBlue],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], life: 20, deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Vynnset = game.as(vynnset);
    Vynnset.playAttack(electrynMindmeldYellow);
    game.closeCombat({ optionals: "accept", entityTargets: "minimum" });
    expectFabPlayer(game.as(dash)).toHaveLife(17);
    expectFabCard(Vynnset, nimblismBlue).toBeIn("graveyard");
  });
});
