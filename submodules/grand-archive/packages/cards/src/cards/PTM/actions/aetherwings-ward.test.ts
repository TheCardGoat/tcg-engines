import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { flickeringCinder } from "../../DTR/actions/flickering-cinder.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { trivariateDream } from "../../DTR/weapons/trivariate-dream.ts";
import { aetherwingsWard } from "./aetherwings-ward.ts";
import { it, expect } from "vitest";

/** @covers avTtlUGinE-a1 */
for (const distant of [true, false])
  it(`protects only a controlled Aetherwing and checks the champion for the draw, distant=${distant}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(aetherwingsWard, {
      reserve: 4,
      zones: {
        field: [trivariateDream, trainingSword],
        hand: [aetherwingsWard, flickeringCinder],
        "main-deck": copies(2),
      },
      opponent: { field: [trivariateDream], "main-deck": copies(2) },
    });
    const weapon = p.card(trivariateDream),
      top = p.zone("main-deck")[0]!;
    if (distant) {
      p.activate(flickeringCinder, {
        targets: { "target-1": [q.zone("field")[0]!.objectId] },
        reservePayment: pay(1),
      });
      passEffectsStack(game);
    }
    const protectedWeapon = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(weapon)).some(
        (k) => k.name === "spellshroud",
      );
    for (const invalid of [p.card(trainingSword), q.card(trivariateDream)])
      expect(() =>
        p.activate(aetherwingsWard, {
          targets: { "target-1": [invalid.objectId] },
          reservePayment: pay(2),
        }),
      ).toThrow();
    expect(protectedWeapon()).toBe(false);
    activateFor(aetherwingsWard, 2, { targets: { "target-1": [weapon.objectId] } });
    passEffectsStack(game);
    expect(protectedWeapon()).toBe(true);
    expect(object(top).zone).toBe(distant ? "hand" : "main-deck");
    advanceToMain(game, q.id);
    expect(protectedWeapon()).toBe(false);
  });
