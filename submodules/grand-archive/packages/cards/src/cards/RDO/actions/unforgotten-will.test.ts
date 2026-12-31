import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { unforgottenWill } from "./unforgotten-will.ts";
import { it, expect } from "vitest";

/** @covers Yj77WUumhk-a1 */
/** @covers Yj77WUumhk-a2 */
for (const makeOmen of [true, false])
  it(`draws into memory on self-banishment and taxes only own three-cost activations while an omen, marked=${makeOmen}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(unforgottenWill, {
      reserve: 12,
      zones: {
        hand: [blitzMage, giantTortoise, ...(makeOmen ? [unforgottenWill] : [])],
        banishment: makeOmen ? [] : [unforgottenWill],
        "main-deck": [giantTortoise],
      },
      opponent: { hand: [nascentBlast, ...copies(3)] },
    });
    const source = p.card(unforgottenWill),
      draw = p.zone("main-deck")[0]!;
    if (makeOmen) {
      activateFor(source, 3);
      passEffectsStack(game);
    }
    expect(object(source).zone).toBe("banishment");
    expect(object(source).counters.omen ?? 0).toBe(Number(makeOmen));
    expect(object(draw).zone).toBe(makeOmen ? "memory" : "main-deck");
    activateFor(blitzMage, makeOmen ? 4 : 3);
    passEffectsStack(game);
    activateFor(giantTortoise, 4);
    passEffectsStack(game);
    p.pass();
    q.activate(nascentBlast, {
      targets: { "target-1": [p.zone("field")[0]!.objectId] },
      reservePayment: q
        .cards(woodlandSquirrels)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
    });
    passEffectsStack(game);
    expect(q.zone("memory")).toHaveLength(3);
  });
