import { finishOptionalAetherwingLoad } from "../../../testing/optional-aetherwing-load.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { trivariateDream } from "../../DTR/weapons/trivariate-dream.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { proveClassBonusFastActivation } from "../../../testing/class-bonus-fast-activation.ts";
import { describe, it, expect } from "vitest";
import { drownInAether } from "./drown-in-aether.ts";

/** @covers gnfbp3g8iw-a1 */
describe("Drown in Aether Fast Activation", () => {
  proveClassBonusFastActivation(drownInAether, "rested-ally");
});

/** @covers gnfbp3g8iw-a2 */
for (const load of [true, false])
  it(`reduces a rested ally's life before loading and expires at end of turn, load=${load}`, () => {
    const { game, p, q, stat, pay, activateFor } = cardScenario(drownInAether, {
      reserve: 3,
      zones: { field: [giantTortoise, trivariateDream, trainingSword], hand: [drownInAether] },
      opponent: { field: [giantTortoise, trivariateDream], "main-deck": copies(2) },
    });
    const source = p.card(drownInAether),
      ally = p.card(giantTortoise),
      host = p.card(trivariateDream);
    const targets = { "target-1": [ally.objectId] };
    expect(() => p.activate(source, { reservePayment: pay(2), targets })).toThrow();
    p.declareAttack(ally, q.zone("field")[0]!);
    game.resolveCombatWithoutRetaliation();
    activateFor(source, 2, { targets });
    passEffectsStack(game);
    expect(stat(ally, "life")).toBe(3);
    finishOptionalAetherwingLoad(game, source.objectId, host.objectId, load, [
      p.card(trainingSword).objectId,
      q.card(trivariateDream).objectId,
    ]);
    advanceToMain(game, q.id);
    expect(stat(ally, "life")).toBe(6);
  });
