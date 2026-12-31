import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { whirlwindThreads } from "../../HVN/actions/whirlwind-threads.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { skirtingStep } from "./skirting-step.ts";

/** @covers brq9x9z2k2-a1 */
describe("Skirting Step — Imbue keyword", () => {
  proveImbueKeyword({
    card: skirtingStep,
    cost: { kind: "reserve", amount: 2 },
    threshold: 2,
    requirement: "source-elements",
  });
});

/** @covers brq9x9z2k2-a2 */
for (const imbued of [true, false])
  it(`makes the target distant and gates the draw and prevention on Imbue, imbued=${imbued}`, () => {
    const f = cardScenario(skirtingStep, {
      reserve: 2,
      zones: {
        field: [giantTortoise],
        hand: [skirtingStep, ...copies(2, whirlwindThreads), ...damageSpells(2)],
        "main-deck": copies(1),
      },
    });
    const { game, p, object } = f,
      target = p.card(giantTortoise),
      top = p.zone("main-deck")[0]!;
    p.activate(skirtingStep, {
      revealForImbue: imbued,
      reservePayment: p
        .cards(whirlwindThreads)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      targets: { "target-1": [target.objectId] },
    });
    passEffectsStack(game);
    expect(object(target).states.has("distant")).toBe(true);
    expect(object(top).zone).toBe(imbued ? "hand" : "main-deck");
    dealSpellDamage(f, target, 2);
    expect(game.markedDamage(target.objectId)).toBe(imbued ? 1 : 2);
  });
