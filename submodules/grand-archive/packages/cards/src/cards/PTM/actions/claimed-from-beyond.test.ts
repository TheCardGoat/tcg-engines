import { expect, it } from "vitest";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { platedBullet } from "../../P24/items/plated-bullet.ts";
import { emeraldPistol } from "../../MRC/weapons/emerald-pistol.ts";
import { claimedFromBeyond } from "./claimed-from-beyond.ts";

/** @covers nzt7qILJSl-a1 */
for (const match of [true, false]) {
  it(`compares card types on resolution, ignoring Regalia and opposing banishment, match=${match}`, () => {
    const { game, p, q, pay, object } = cardScenario(claimedFromBeyond, {
      reserve: 3,
      zones: {
        hand: [claimedFromBeyond],
        banishment: [platedBullet, ...(match ? [emeraldPistol] : [])],
      },
      opponent: { field: [trainingSword], banishment: [emeraldPistol] },
    });
    const target = q.card(trainingSword);
    const before = game.state;
    expect(() =>
      p.activate(claimedFromBeyond, {
        reservePayment: pay(3),
        targets: {
          "target-1": [q.zone("field").find((ref) => ref.objectId !== target.objectId)!.objectId],
        },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    p.activate(claimedFromBeyond, {
      reservePayment: pay(3),
      targets: { "target-1": [target.objectId] },
    });
    expect(object(target).zone).toBe("field");
    passEffectsStack(game);
    expect(object(target).zone).toBe(match ? "banishment" : "field");
    expect(p.cards(claimedFromBeyond, { zone: "graveyard" })).toHaveLength(1);
  });
}
