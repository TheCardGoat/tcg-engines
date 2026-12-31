import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { maledictumVitae } from "../../SP4/actions/maledictum-vitae.ts";
import { reverseAffliction } from "./reverse-affliction.ts";
import { it, expect } from "vitest";

/** @covers 1bxh5xz2uz-a1 */
for (const own of [true, false])
  it(`banishes a Curse from the friendly lineage but marks only a card its controller owns, owned=${own}`, () => {
    const { game, p, q, pay, object } = cardScenario(reverseAffliction, {
      firstPlayer: own ? "playerOne" : "playerTwo",
      reserve: 4,
      zones: {
        hand: [reverseAffliction, ...(own ? [maledictumVitae] : [])],
        "main-deck": copies(2),
      },
      opponent: { hand: own ? [] : [maledictumVitae, ...copies(2)] },
    });
    const hero = p.zone("field")[0]!,
      caster = own ? p : q,
      curse = caster.card(maledictumVitae);
    caster.activate(curse, {
      targets: { "target-champion": [hero.objectId] },
      reservePayment: caster
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 2)
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
    });
    passEffectsStack(game);
    expect(object(curse).hostId).toBe(hero.objectId);
    if (!own) advanceToMain(game, p.id);
    p.activate(reverseAffliction, { reservePayment: pay(1) });
    passEffectsStack(game);
    expect(() => answerDecision(game, "resolve-effect-choice", [hero.objectId])).toThrow();
    answerDecision(game, "resolve-effect-choice", [curse.objectId]);
    passEffectsStack(game);
    expect(object(curse).zone).toBe("banishment");
    expect(object(curse).counters.omen ?? 0).toBe(Number(own));
    expect(caster.zone("banishment")).toContainEqual(curse);
  });
