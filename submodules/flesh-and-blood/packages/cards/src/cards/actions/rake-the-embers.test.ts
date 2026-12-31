import { describe, expect, it } from "vitest";
import {
  expectFabCard,
  expectFabPlayer,
  FAB_MANUAL_HARNESS,
  FabTestEngine,
} from "@tcg/flesh-and-blood-engine/testing";
import { dash } from "../heroes/dash.ts";
import { dromai } from "../heroes/dromai.ts";
import { ash } from "../tokens/ash.ts";
import { rakeTheEmbersRed, rakeTheEmbersYellow, rakeTheEmbersBlue } from "./rake-the-embers.ts";

/**
 * Rake the Embers (DRO011) — Draconic Illusionist Action, cost 1, 2{d}, go again.
 *
 * Printed: "Create an Ash token, then transform up to 3 ash you control into
 * Aether Ashwings.\nGo again"
 */

describe("Rake the Embers (DRO011) AAA", () => {
  it.each([
    { card: rakeTheEmbersRed, count: 3 },
    { card: rakeTheEmbersYellow, count: 2 },
    { card: rakeTheEmbersBlue, count: 1 },
  ])(
    "$card.slug creates a distinct Ashwing per transformed Ash, up to $count",
    ({ card, count }) => {
      const game = FabTestEngine.start(
        {
          hero: dromai,
          hand: [card],
          arena: Array.from({ length: count - 1 }, () => ash),
          resourcePoints: 1,
          actionPoints: 1,
          deck: 6,
        },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Dromai = game.as(dromai);
      Dromai.play(card);
      game.helpers.resolveUntilIdle({ optionalBoolean: false, entityTargets: "maximum" });
      const wings = Dromai.cardsIn("arena", "token:aether-ashwing");
      expect(wings).toHaveLength(count);
      const materials = wings.map((wing) => {
        const under = game.getState().containers.subcardsByHostId[wing.instanceId] ?? [];
        expect(under).toHaveLength(1);
        expectFabCard(Dromai, wing).toHaveKeyword("phantasm");
        return under[0];
      });
      expect(new Set(materials).size).toBe(count);
      expectFabCard(Dromai, card).toBeIn("graveyard");
    },
  );

  it("boundary: taking the minimum transform leaves the created Ash", () => {
    const game = FabTestEngine.start(
      {
        hero: dromai,
        hand: [rakeTheEmbersRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dromai = game.as(dromai);

    Dromai.play(rakeTheEmbersRed);
    game.helpers.resolveUntilIdle({ optionalBoolean: false, entityTargets: "minimum" });

    expect(Dromai.zone("arena")).toContain("token:ash");
    expect(Dromai.zone("arena")).not.toContain("token:aether-ashwing");
  });

  it("timing: go again refunds the action point spent to play this", () => {
    const game = FabTestEngine.start(
      {
        hero: dromai,
        hand: [rakeTheEmbersRed],
        resourcePoints: 1,
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dromai = game.as(dromai);

    Dromai.play(rakeTheEmbersRed);
    game.helpers.resolveUntilIdle({ optionalBoolean: false, entityTargets: "minimum" });

    expectFabPlayer(Dromai).toHaveAP(1);
  });
});
