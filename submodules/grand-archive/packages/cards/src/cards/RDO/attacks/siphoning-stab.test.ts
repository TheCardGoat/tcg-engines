import { attackScenario } from "../../../testing/attack-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { steelHalberd } from "../../P24/weapons/steel-halberd.ts";
import { siphoningStab } from "./siphoning-stab.ts";
import { it, expect } from "vitest";

/** @covers iZRVjvAZVG-a1 */
for (const branch of ["Polearm", "reduced", "off-class", "Sword", "unarmed"])
  it(`recovers actual damage only for a matching Polearm hit, ${branch}`, () => {
    const { game, p, q, attack, hero, foe, object, stat } = attackScenario(siphoningStab, 2, {
      matching: branch !== "off-class",
      damage: 10,
      zones: { field: [steelHalberd, trainingSword] },
      opponent: { hand: [waterBarrier, ...copies(3)] },
    });
    const weapon =
      branch === "unarmed"
        ? undefined
        : branch === "Sword"
          ? p.card(trainingSword)
          : p.card(steelHalberd);
    const amount = branch === "reduced" ? 1 : 3 + (weapon ? stat(weapon, "power")! : 0);
    attack(foe, hero, weapon);
    if (branch === "reduced") {
      p.pass();
      q.activate(waterBarrier, {
        reservePayment: q
          .cards(woodlandSquirrels)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
    }
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(amount);
    expect(object(hero).damage).toBe(
      10 - (branch === "Polearm" || branch === "reduced" ? amount : 0),
    );
  });
