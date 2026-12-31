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
import {
  skitteringSandsRed,
  skitteringSandsYellow,
  skitteringSandsBlue,
} from "./skittering-sands.ts";

/**
 * Skittering Sands (DRO013) — Draconic Illusionist Action, cost 0, 2{d}, go again.
 *
 * Printed: "Transform target ash you control into an Aether Ashwing. It gains
 * +3{p} until end of turn.\nGo again"
 *
 */

describe("Skittering Sands (DRO013) AAA", () => {
  it.each([
    { card: skitteringSandsRed, power: 4 },
    { card: skitteringSandsYellow, power: 3 },
    { card: skitteringSandsBlue, power: 2 },
  ])(
    "$card.slug increases the transformed Ashwing to $power power only for this turn",
    ({ card, power }) => {
      const game = FabTestEngine.start(
        { hero: dromai, hand: [card], arena: [ash], actionPoints: 1, deck: 6 },
        { hero: dash, hand: [], deck: 6 },
        FAB_MANUAL_HARNESS,
      );
      const Dromai = game.as(dromai);
      const material = Dromai.cardIn("arena", ash).instanceId;
      Dromai.play(card, { targetInstanceId: material });
      game.helpers.resolveUntilIdle({ optionalBoolean: false });
      expectFabCard(Dromai, card).toBeIn("graveyard");
      const wing = Dromai.cardIn("arena", "token:aether-ashwing");
      expectFabCard(Dromai, wing).toHavePower(power);
      expect(wing.instanceId).not.toBe(material);
      expect(game.getState().containers.subcardsByHostId[wing.instanceId]).toEqual([material]);
      expect(game.getState().objects[material]?.canonicalId).toBe(ash.canonicalId);
      expectFabCard(Dromai, wing).toHaveKeyword("phantasm");
      expect(Dromai.zone("arena")).not.toContain(ash.canonicalId);
      Dromai.endTurn();
      game.helpers.resolveUntilIdle();
      expectFabCard(Dromai, wing).toHavePower(1);
    },
  );

  it("requires a target Ash controlled by the acting player", () => {
    const game = FabTestEngine.start(
      { hero: dromai, hand: [skitteringSandsRed], actionPoints: 1, deck: 6 },
      { hero: dash, arena: [ash], hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dromai = game.as(dromai);
    expect(() => Dromai.play(skitteringSandsRed)).toThrow(/target|leg[a-z]+|Ash/i);
    expectFabCard(Dromai, skitteringSandsRed).toBeIn("hand");
    expectFabCard(game.as(dash), ash).toBeIn("arena");
    expectFabPlayer(Dromai).toHaveAP(1);
  });

  it("timing: go again refunds the action point spent to play this", () => {
    const game = FabTestEngine.start(
      {
        hero: dromai,
        hand: [skitteringSandsRed],
        arena: [ash],
        actionPoints: 1,
        deck: 6,
      },
      { hero: dash, hand: [], deck: 6 },
      FAB_MANUAL_HARNESS,
    );
    const Dromai = game.as(dromai);

    Dromai.play(skitteringSandsRed, {
      targetInstanceId: Dromai.cardIn("arena", ash).instanceId,
    });
    game.helpers.resolveUntilIdle({ optionalBoolean: false });

    expectFabPlayer(Dromai).toHaveAP(1);
  });
});
