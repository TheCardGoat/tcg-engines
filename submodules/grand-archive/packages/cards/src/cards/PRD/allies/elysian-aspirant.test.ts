import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { evasiveManeuvers } from "../../P24/actions/evasive-maneuvers.ts";
import { describe, it, expect } from "vitest";
import { elysianAspirant } from "./elysian-aspirant.ts";
import { proveElysianAura } from "../../../testing/elysian-aura.ts";

/** @covers HHtlkEeyQR-a1 */
/** @covers HHtlkEeyQR-a2 */
describe("elysian-aspirant — Elysian Aura", () => {
  proveElysianAura(elysianAspirant, 1);
});

/** @covers HHtlkEeyQR-a3 */
for (const accept of [true, false])
  it(`can deal two unpreventable damage before drawing despite an active shield, accept=${accept}`, () => {
    const kill = removeAllies();
    const { game, p, object, pay } = cardScenario(elysianAspirant, {
      reserve: 1,
      zones: {
        field: [elysianAspirant],
        hand: [kill, evasiveManeuvers],
        "main-deck": [giantTortoise],
      },
    });
    const hero = p.zone("field")[0]!,
      top = p.zone("main-deck")[0]!;
    p.activate(evasiveManeuvers, {
      reservePayment: pay(1),
      targets: { "target-1": [hero.objectId] },
    });
    passEffectsStack(game);
    p.activate(kill);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(0);
    expect(object(top).zone).toBe("main-deck");
    answerDecision(game, "resolve-optional-effect", accept);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(accept ? 2 : 0);
    expect(object(top).zone).toBe(accept ? "hand" : "main-deck");
  });
