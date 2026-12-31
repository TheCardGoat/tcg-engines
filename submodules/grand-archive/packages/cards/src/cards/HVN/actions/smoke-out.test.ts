import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { cheshireCatImpishGrin } from "../../P26/allies/cheshire-cat-impish-grin.ts";
import { hideInBush } from "../../MRC/actions/hide-in-bush.ts";
import { smokeOut } from "./smoke-out.ts";
import { it, expect } from "vitest";

/** @covers vjonmi9jjq-a1 */
for (const mode of ["ordinary", "before", "response", "other"])
  it(`checks Stealth only on the chosen unit as the Skill resolves, ${mode}`, () => {
    const { p, q, game, pay, object } = cardScenario(smokeOut, {
      reserve: 6,
      zones: { hand: [smokeOut, hideInBush], field: [trainingSword] },
      opponent: { field: [cheshireCatImpishGrin] },
    });
    const hero = p.zone("field")[0]!,
      target = mode === "other" ? q.zone("field")[0]! : hero;
    const hide = () => p.activate(hideInBush, { reservePayment: pay(5) });
    if (mode === "before" || mode === "other") {
      hide();
      passEffectsStack(game);
    }
    expect(() =>
      p.activate(smokeOut, {
        targets: { "target-1": [p.card(trainingSword).objectId] },
        reservePayment: pay(1),
      }),
    ).toThrow();
    p.activate(smokeOut, { targets: { "target-1": [target.objectId] }, reservePayment: pay(1) });
    if (mode === "response") hide();
    passEffectsStack(game);
    expect(object(target).damage).toBe(mode === "response" || mode === "before" ? 4 : 1);
    expect(game.state.eventHistory.filter((e) => e.type === "damage-marked")).toHaveLength(1);
  });
