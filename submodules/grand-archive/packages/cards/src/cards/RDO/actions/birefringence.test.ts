import {
  answerDecision,
  currentDecision,
  passEffectsStack,
  declareResolvedAttack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { searingRebuke } from "../../HVN/actions/searing-rebuke.ts";
import { recklessSlash } from "../../DEMO22/attacks/reckless-slash.ts";
import { birefringence } from "./birefringence.ts";
import { it, expect } from "vitest";

/** @covers wuTQLLq5US-a1 */
for (const branch of ["same", "different", "decline", "no class", "enemy", "no hit"])
  it(`grants an optional extra attack on hit with a fresh copy in the new intent, ${branch}`, () => {
    const enemy = branch === "enemy";
    const { game, p, q, object, pay } = cardScenario(birefringence, {
      matching: branch !== "no class",
      firstPlayer: enemy ? "playerTwo" : "playerOne",
      reserve: 5,
      zones: { hand: [birefringence, recklessSlash] },
      opponent: { hand: [recklessSlash, searingRebuke, ...copies(2)], field: [giantTortoise] },
    });
    const actor = enemy ? q : p,
      hero = actor.zone("field")[0]!,
      foe = (enemy ? p : q).zone("field")[0]!,
      source = actor.card(recklessSlash);
    actor.activate(source, {
      attackAttackerId: hero.objectId,
      reservePayment: enemy
        ? q
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }))
        : pay(2),
    });
    passEffectsStack(game);
    declareResolvedAttack(game, hero.objectId, foe.objectId, "first attack");
    if (enemy) q.pass();
    const grant = (id: typeof hero.objectId) =>
      p.activate(birefringence, {
        reservePayment: pay(2),
        targets: { "target-attack-card": [id] },
      });
    expect(() => grant(hero.objectId)).toThrow();
    if (enemy || branch === "no class") {
      expect(() => grant(source.objectId)).toThrow();
      return;
    }
    grant(source.objectId);
    passEffectsStack(game);
    if (branch === "no hit") {
      p.pass();
      q.activate(searingRebuke, {
        reservePayment: q
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
    }
    const ally = q.card(giantTortoise);
    let offers = 0,
      additional = 0;
    for (
      let step = 0;
      step < 80 && (game.state.combat || game.state.stack.length || game.state.decision);
      step++
    ) {
      const d = currentDecision(game);
      if (d?.kind === "choose-retaliators") answerDecision(game, d.kind, []);
      else if (d?.kind === "resolve-optional-effect") {
        offers++;
        answerDecision(game, d.kind, branch !== "decline");
      } else if (d?.kind === "announce-effect-attack") {
        additional++;
        expect(() => answerDecision(game, d.kind, { targetIds: [hero.objectId] })).toThrow();
        answerDecision(game, d.kind, {
          targetIds: [branch === "different" ? ally.objectId : foe.objectId],
        });
        const intent = game.state.combat?.intentIds ?? [];
        expect(intent).toHaveLength(1);
        expect(game.state.objects[intent[0]!]).toMatchObject({
          hostId: hero.objectId,
          definitionId: recklessSlash.canonicalId,
          copy: { sourceObjectId: source.objectId },
        });
      } else {
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error(wait.kind);
        game.player(wait.playerId).pass();
      }
    }
    expect(offers).toBe(branch === "no hit" ? 0 : 1);
    expect(additional).toBe(branch === "decline" || branch === "no hit" ? 0 : 1);
    expect(game.state.combat).toBeNull();
    expect(object(source).zone).toBe("graveyard");
    expect(object(foe).damage).toBe(branch === "no hit" ? 0 : branch === "same" ? 6 : 3);
    expect(game.markedDamage(ally.objectId)).toBe(branch === "different" ? 3 : 0);
    expect(Object.values(game.state.objects).some((o) => o.copy)).toBe(false);
  });
