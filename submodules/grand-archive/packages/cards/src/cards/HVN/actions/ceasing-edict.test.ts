import { expect, it } from "vitest";
import {
  chooseCurrents,
  currentsCardFixture,
  currentsPayment,
} from "../../../testing/currents-card-fixture.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { ceasingEdict } from "./ceasing-edict.ts";

/** @covers 4f3bi5lohu-a1 */
/** @covers 4f3bi5lohu-a2 */
for (const bonus of [true, false])
  for (const direction of bonus
    ? (["north", "east", "south", "west"] as const)
    : (["north"] as const))
    for (const combat of [false, true])
      it(`prices by the current direction and ends a live combat only for Kongming, bonus=${bonus}, direction=${direction}, combat=${combat}`, () => {
        const { game, p, q } = currentsCardFixture(
          "p1",
          { field: [giantTortoise], hand: [ceasingEdict, nascentBlast] },
          bonus,
        );
        if (direction !== "north") {
          chooseCurrents(game, p.id, direction);
          passEffectsStack(game);
        }
        const attacker = p.card(giantTortoise),
          foe = q.zone("field")[0]!,
          pending = p.card(nascentBlast);
        if (combat) p.declareAttack(attacker, foe);
        p.activate(pending, {
          targets: { "target-1": [foe.objectId] },
          reservePayment: currentsPayment(game, p.id, 3),
        });
        const use = (n: number) =>
          p.activate(ceasingEdict, { reservePayment: currentsPayment(game, p.id, n) });
        const before = game.state;
        expect(() => use(direction === "south" ? 2 : 0)).toThrow();
        expect(game.state).toEqual(before);
        use(direction === "south" ? 0 : 2);
        passEffectsStack(game);
        expect(game.state.objects[pending.objectId]!.zone).toBe(
          combat && bonus ? "banishment" : "graveyard",
        );
        expect(Boolean(game.state.combat)).toBe(combat && !bonus);
        game.resolveCombatWithoutRetaliation();
        expect(game.state.objects[foe.objectId]!.damage).toBe(combat && bonus ? 0 : combat ? 4 : 3);
        expect(game.state.turn.phase).toBe("main");
      });

// The normal direction-changing card requires Kongming. Supply the same choice
// independently to test whether the discount itself requires that lineage.
const rotate = entryConditionResponse("rotate-eddies", {
  kind: "choose-direction",
  player: "controller",
  state: "shifting-currents",
  directions: ["north", "east", "south", "west"],
  differentFromCurrent: true,
});

for (const actor of ["p1", "p2"])
  for (const bonus of [true, false])
    for (const direction of ["north", "east", "south", "west"] as const)
      for (const attack of [false, true]) {
        it(`${actor}: South discounts independently of Kongming ending combat (direction=${direction},bonus=${bonus},attack=${attack})`, () => {
          const { game, p, q, champion } = currentsCardFixture(
            actor,
            { field: [giantTortoise], hand: [ceasingEdict, fireball, rotate] },
            bonus,
          );
          if (direction !== "north") {
            if (bonus) chooseCurrents(game, actor, direction);
            else {
              p.activate(rotate);
              passEffectsStack(game);
              answerDecision(game, "resolve-direction-choice", direction);
            }
            passEffectsStack(game);
          }
          const victim = q.card(champion);
          if (attack) p.declareAttack(p.card(giantTortoise), victim);
          const pending = p.card(fireball);
          p.activate(pending, {
            targets: { "target-1": [p.card(champion).objectId] },
            reservePayment: currentsPayment(game, p.id, 4),
          });
          const cost = direction === "south" ? 0 : 2;
          const before = game.state;
          const memory = p.zone("memory").length;
          const use = (n: number) =>
            p.activate(ceasingEdict, { reservePayment: currentsPayment(game, p.id, n) });
          expect(() => use(cost ? 0 : 2)).toThrow();
          expect(game.state).toEqual(before);
          use(cost);
          expect(p.zone("memory")).toHaveLength(memory + cost);
          const copy = restoreImbuedEntry(game);
          passEffectsStack(copy);
          expect(copy.state.objects[pending.objectId]!.zone).toBe(
            attack && bonus ? "banishment" : "graveyard",
          );
          expect(copy.state.stack).toHaveLength(0);
          expect(copy.markedDamage(p.card(champion).objectId)).toBe(attack && bonus ? 0 : 1);
          expect(Boolean(copy.state.combat)).toBe(attack && !bonus);
          if (copy.state.combat) copy.resolveCombatWithoutRetaliation();
          expect(copy.markedDamage(victim.objectId)).toBe(attack && !bonus ? 1 : 0);
        });
      }
