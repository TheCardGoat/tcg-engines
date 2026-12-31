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
import { nimblismBlue } from "./nimblism.ts";
import { dustupRed, dustupYellow, dustupBlue } from "./dustup.ts";

/**
 * Dustup (DRO014) — Draconic Illusionist Action - Attack. Red 0-cost 4{p}/3{d}.
 * When this hits, create an Ash token, then transform up to 1 ash you control
 * into an Aether Ashwing.
 */

describe("Dustup (DRO014) AAA", () => {
  it.each([dustupRed, dustupYellow, dustupBlue])(
    "can transform the only Ash created by a hit from $slug",
    (card) => {
      const game = FabTestEngine.start(
        { hero: dromai, hand: [card], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Dromai = game.as(dromai);
      Dromai.playAttack(card);
      game.closeCombat({ entityTargets: "maximum" });
      expectFabPlayer(Dromai).toHaveTokenCount("ash", 0);
      const wing = Dromai.cardIn("arena", "token:aether-ashwing");
      const material = game.getState().containers.subcardsByHostId[wing.instanceId] ?? [];
      expect(material).toHaveLength(1);
      expect(game.getState().objects[material[0]!]?.canonicalId).toBe("token:ash");
      expectFabCard(Dromai, wing).toHaveKeyword("phantasm");
    },
  );

  it("can leave the created Ash in the arena without transforming it", () => {
    const game = FabTestEngine.start(
      { hero: dromai, hand: [dustupRed], actionPoints: 1, deck: 6 },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dromai = game.as(dromai);
    Dromai.playAttack(dustupRed);
    game.closeCombat({ entityTargets: "minimum" });
    expectFabPlayer(Dromai).toHaveTokenCount("ash", 1);
    expect(Dromai.zone("arena")).not.toContain("token:aether-ashwing");
  });

  it("boundary: a blocked miss creates no Ash and no Ashwing", () => {
    const game = FabTestEngine.start(
      { hero: dromai, hand: [dustupRed], actionPoints: 1, deck: 6 },
      {
        hero: dash,
        life: 20,
        hand: [nimblismBlue, nimblismBlue],
        deck: 6,
      },
      FAB_MANUAL_HARNESS,
    );
    const Dromai = game.as(dromai);
    const Dash = game.as(dash);

    Dromai.playAttack(dustupRed);
    Dash.defendWith(nimblismBlue, nimblismBlue);
    game.closeCombat();

    expect(Dromai.zone("arena")).not.toContain("token:aether-ashwing");
    expectFabPlayer(Dromai).toHaveTokenCount("ash", 0);
    expectFabPlayer(Dash).toHaveLife(20);
  });

  it("timing: transform is up to 1 — a second Ash remains after converting one", () => {
    const game = FabTestEngine.start(
      {
        hero: dromai,
        hand: [dustupRed],
        arena: [ash],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, life: 20, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dromai = game.as(dromai);

    Dromai.playAttack(dustupRed);
    game.closeCombat({ entityTargets: "maximum" });

    expect(Dromai.zone("arena")).toContain("token:aether-ashwing");
    expectFabPlayer(Dromai).toHaveTokenCount("ash", 1);
  });
});
