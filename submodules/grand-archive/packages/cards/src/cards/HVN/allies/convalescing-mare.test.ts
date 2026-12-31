import { damageScenario } from "../../../testing/damage-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { proveClassBonusFastActivation } from "../../../testing/class-bonus-fast-activation.ts";
import { describe, it, expect } from "vitest";
import { convalescingMare } from "./convalescing-mare.ts";

/** @covers ysj63dw50a-a1 */
describe("Convalescing Mare Fast Activation", () => {
  proveClassBonusFastActivation(convalescingMare, "none");
});

/** @covers ysj63dw50a-a2 */
for (const matching of [true, false])
  it(`recovers one and increases life only for other allies present at resolution, matching=${matching}`, () => {
    const { p, q, game, stat, object, activateFor } = damageScenario(convalescingMare, 3, {
      matching,
      reserve: 3,
      zones: {
        hand: [convalescingMare, woodlandSquirrels],
        field: [giantTortoise, blitzMage],
        "main-deck": copies(4),
      },
      opponent: { field: [giantTortoise], "main-deck": copies(4) },
    });
    const hero = p.zone("field")[0]!;
    activateFor(convalescingMare, 2);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(matching ? 2 : 3);
    expect(stat(p.card(convalescingMare), "life")).toBe(3);
    expect(stat(q.card(giantTortoise), "life")).toBe(6);
    expect(stat(p.card(giantTortoise), "life")).toBe(matching ? 7 : 6);
    expect(stat(p.card(blitzMage), "life")).toBe(matching ? 2 : 1);
    p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
    passEffectsStack(game);
    expect(stat(p.card(woodlandSquirrels, { zone: "field" }), "life")).toBe(1);
    advanceToMain(game, q.id);
    expect(stat(p.card(giantTortoise), "life")).toBe(6);
  });
