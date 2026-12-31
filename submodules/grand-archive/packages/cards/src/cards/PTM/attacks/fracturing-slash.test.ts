import { sheenScenario } from "../../../testing/fractured-memories-fixture.ts";
import {
  answerDecision,
  passEffectsStack,
  declareResolvedAttack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { automatedGardener } from "../../ALC/allies/automated-gardener.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { seepIntoTheMind } from "../../P25/actions/seep-into-the-mind.ts";
import { fracturingSlash } from "./fracturing-slash.ts";
import { it, expect } from "vitest";

/** @covers vproiWE55M-a1 */
for (const n of [0, 1, 3])
  it(`moves up to three from other units to the declared defender, moved=${n}`, () => {
    const { game, p, q, object, pay, hero, foe } = sheenScenario(0, {
      reserve: 8,
      zones: { hand: [fracturingSlash, ...copies(2, seepIntoTheMind)] },
      opponent: { field: [giantTortoise, automatedGardener] },
    });
    const donors = [q.card(giantTortoise), q.card(automatedGardener)];
    for (const donor of donors) {
      p.activate(p.cards(seepIntoTheMind, { zone: "hand" })[0]!, {
        reservePayment: pay(3),
        targets: { "target-player": [q.id] },
      });
      passEffectsStack(game);
      answerDecision(game, "resolve-effect-choice", [donor.objectId]);
      passEffectsStack(game);
    }
    p.activate(fracturingSlash, { attackAttackerId: hero.objectId, reservePayment: pay(2) });
    passEffectsStack(game);
    declareResolvedAttack(game, hero.objectId, foe.objectId, "attack the opposing champion");
    advanceCombatToTrigger(game, "vproiWE55M-a1");
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", n > 0);
    if (n > 0) {
      const before = game.state;
      const allocate = (x: number, y: number) =>
        answerDecision(game, "resolve-counter-allocation", {
          allocations: donors
            .map((d, i) => ({ objectId: d.objectId, amount: i ? y : x }))
            .filter((a) => a.amount),
        });
      expect(() => allocate(2, 2)).toThrow();
      expect(game.state).toEqual(before);
      allocate(1, n - 1);
    }
    advanceCombatToTrigger(game, "UAJGQFbXjs-a11001");
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", false);
    game.resolveCombatWithoutRetaliation();
    expect(donors.map((d) => object(d).counters["named:sheen"] ?? 0)).toEqual(
      n ? [2, 4 - n] : [3, 3],
    );
    expect(object(foe).counters["named:sheen"] ?? 0).toBe(n);
    expect(object(foe).damage).toBe(3);
  });
