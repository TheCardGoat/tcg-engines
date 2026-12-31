import {
  answerDecision,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { describe, it, expect } from "vitest";
import { purifiedShot } from "./purified-shot.ts";
import { proveLoadBullet, gunScenario } from "../../../testing/load-bullet.ts";

/** @covers dcgw05q66h-a1 */
describe("purifiedShot — load into an unloaded Gun", () => {
  proveLoadBullet({ card: purifiedShot, abilityId: "dcgw05q66h-a1", reserveCost: 0 });
});

/** @covers dcgw05q66h-a2 */
for (const branch of ["choose none", "one", "two", "reduced", "no class", "ally"])
  it(`banishes up to the champion hit damage from the opponent's graveyard, ${branch}`, () => {
    const { p, q, game, object, foe, attack } = gunScenario(
      purifiedShot,
      purifiedShot,
      "dcgw05q66h-a1",
      {
        matching: branch !== "no class",
        zones: { hand: copies(3), graveyard: [giantTortoise] },
        opponent: {
          field: [giantTortoise],
          hand: [waterBarrier, ...copies(3)],
          graveyard: copies(3, blitzMage),
        },
      },
    );
    if (branch === "reduced") {
      p.pass();
      q.activate(waterBarrier, {
        reservePayment: q
          .cards(woodlandSquirrels)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
    }
    attack(branch === "ally" ? q.card(giantTortoise) : foe);
    const n = branch === "two" ? 2 : branch === "one" || branch === "reduced" ? 1 : 0;
    const cards = q.cards(blitzMage);
    if (branch !== "no class" && branch !== "ally") {
      advanceCombatToTrigger(game, "dcgw05q66h-a2");
      passEffectsStack(game);
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: p.id });
      const cap = branch === "reduced" ? 1 : 2;
      for (const invalid of [
        [p.card(giantTortoise)],
        [p.zone("hand")[0]!],
        [q.card(giantTortoise)],
        cards.slice(0, cap + 1),
      ])
        expect(() =>
          answerDecision(
            game,
            "resolve-effect-choice",
            invalid.map((c) => c.objectId),
          ),
        ).toThrow();
      answerDecision(
        game,
        "resolve-effect-choice",
        cards.slice(0, n).map((c) => c.objectId),
      );
      passEffectsStack(game);
    }
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(branch === "ally" ? 0 : branch === "reduced" ? 1 : 2);
    expect(q.cards(blitzMage, { zone: "banishment" })).toEqual(cards.slice(0, n));
    expect(p.zone("hand")).toHaveLength(3);
  });
