import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { advanceToMain, answerDecision, currentDecision } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { sharedFervor } from "../actions/shared-fervor.ts";
import { crowdsFavor } from "./crowds-favor.ts";
import { it, expect } from "vitest";

/** @covers gpmJdGYqoC-a1 */
it("transfers Favor to a new controller and removes the former controller's status", () => {
  const { game, p, q, r, pay, pass, hasFavor } = pantheon(crowdsFavor, {
    definitions: [crowdsFavor],
    reserve: 1,
    zones: { hand: [sharedFervor] },
    second: { hand: [sharedFervor, woodlandSquirrels] },
  });
  p.activate(sharedFervor, { reservePayment: pay(1) });
  pass();
  expect(hasFavor()).toBe(true);
  expect(hasFavor(q)).toBe(false);
  advanceToMain(game, q.id);
  q.activate(sharedFervor, {
    reservePayment: [
      { kind: "card", cardId: q.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
    ],
  });
  pass();
  expect(hasFavor()).toBe(false);
  expect(hasFavor(q)).toBe(true);
  expect(hasFavor(r)).toBe(false);
});

/** @covers gpmJdGYqoC-a2 */
it("charges one reserve for each attack against the favored player only", () => {
  const { game, p, q, r, hero, other, pay, pass, hasFavor } = pantheon(crowdsFavor, {
    definitions: [crowdsFavor],
    reserve: 1,
    zones: { hand: [sharedFervor], field: [giantTortoise] },
    second: { hand: copies(4), field: copies(3, giantTortoise) },
  });
  p.activate(sharedFervor, { reservePayment: pay(1) });
  pass();
  advanceToMain(game, q.id);
  expect(hasFavor()).toBe(true);
  const attackers = q.cards(giantTortoise);
  q.declareAttack(attackers[0]!, r.card(other));
  game.resolveCombatWithoutRetaliation();
  for (const [index, defender] of [hero, p.card(giantTortoise)].entries()) {
    const attack = (n: number) =>
      q.declareAttack(attackers[index + 1]!, defender, {
        reservePayment: q
          .zone("hand")
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
    const before = game.state,
      paid = q.zone("memory").length;
    expect(() => attack(0)).toThrow();
    expect(() => attack(2)).toThrow();
    expect(game.state).toEqual(before);
    attack(1);
    expect(q.zone("memory")).toHaveLength(paid + 1);
    game.resolveCombatWithoutRetaliation();
  }
});

/** @covers gpmJdGYqoC-a3 */
for (const choice of ["pass", "pay", "deny"] as const)
  for (const friendly of [true, false])
    it(`offers negation to the favored player for a card targeting their object, friendly target=${friendly}, response=${choice}`, () => {
      const { game, p, q, r, other, hero, pass, pay, opportunity } = pantheon(crowdsFavor, {
        definitions: [crowdsFavor],
        reserve: 1,
        zones: { hand: [sharedFervor] },
        second: { hand: [nascentBlast, ...copies(5)] },
      });
      p.activate(sharedFervor, { reservePayment: pay(1) });
      pass();
      opportunity(q);
      const target = friendly ? hero : r.card(other),
        source = q.card(nascentBlast);
      const payment = (n: number) =>
        q
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      q.activate(source, {
        targets: { "target-1": [target.objectId] },
        reservePayment: payment(3),
      });
      pass();
      if (friendly) {
        expect(currentDecision(game)?.playerId).toBe(p.id);
        answerDecision(game, "resolve-optional-effect", choice !== "pass");
        if (choice !== "pass") {
          expect(currentDecision(game)?.playerId).toBe(q.id);
          expect(() =>
            answerDecision(game, "resolve-effect-payment", { reservePayment: payment(2) }),
          ).toThrow();
          answerDecision(
            game,
            "resolve-effect-payment",
            choice === "pay" ? { reservePayment: payment(1) } : false,
          );
        }
        pass();
      }
      expect(game.state.decision).toBeNull();
      expect(game.markedDamage(target.objectId)).toBe(0);
      expect(
        game.state.objects[(friendly ? p : r).card(pantheonBarrier).objectId]!.counters.durability,
      ).toBe(friendly && choice === "deny" ? 6 : 3);
      expect(q.zone("memory")).toHaveLength(4 + Number(friendly && choice === "pay"));
    });
