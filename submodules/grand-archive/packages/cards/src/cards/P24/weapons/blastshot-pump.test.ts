import { copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { aeneanWard } from "../../PRD/actions/aenean-ward.ts";
import { incendiaryShot } from "../items/incendiary-shot.ts";
import { gunScenario } from "../../../testing/load-bullet.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { steelSlug } from "../../MRC/items/steel-slug.ts";
import { describe, it, expect } from "vitest";
import { blastshotPump } from "./blastshot-pump.ts";
import { proveGunMustBeLoaded } from "../../../testing/gun-loaded.ts";

/** @covers gmnmp5af09-a1 */
describe("Blastshot Pump — Gun", () => {
  proveGunMustBeLoaded(blastshotPump);
});

/** @covers gmnmp5af09-a2 */
for (const branch of ["hero", "ally", "alone", "no class"])
  it(`the attacker chooses a different opposing unit for combat damage, ${branch}`, () => {
    const { game, p, q, object, foe, hero, attack } = gunScenario(
      blastshotPump,
      steelSlug,
      "ao8bki6fxx-a2",
      {
        gun: blastshotPump,
        matching: branch !== "no class",
        zones: { field: [giantTortoise] },
        opponent: { field: branch === "alone" ? [] : [giantTortoise] },
      },
    );
    const target = branch === "ally" ? q.card(giantTortoise) : foe;
    attack(target);
    const extra = branch === "hero" || branch === "ally";
    if (extra) {
      for (let step = 0; step < 24 && game.state.combat; step++) {
        const decision = game.state.decision;
        if (decision?.kind === "resolve-effect-choice") break;
        if (decision?.kind === "choose-retaliators") answerDecision(game, decision.kind, []);
        else {
          const wait = game.waitState();
          if (wait.kind !== "opportunity") throw new Error(wait.kind);
          game.player(wait.playerId).pass();
        }
      }
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: p.id });
      expect(game.markedDamage(target.objectId)).toBe(0);
      for (const wrong of [target, hero, p.card(giantTortoise)])
        expect(() => answerDecision(game, "resolve-effect-choice", [wrong.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [
        branch === "ally" ? foe.objectId : q.card(giantTortoise).objectId,
      ]);
    }
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(4);
    const combat = game.state.eventHistory.filter(
      (e) => e.type === "damage-marked" && e.combatDamage && e.sourceId === hero.objectId,
    );
    expect(combat).toHaveLength(extra ? 2 : 1);
    if (branch !== "alone")
      expect(game.markedDamage(q.card(giantTortoise).objectId)).toBe(extra ? 4 : 0);
    expect(game.markedDamage(p.card(giantTortoise).objectId)).toBe(0);
  });

it("retains combat and On Hit for each damaged unit after restoring the choice", () => {
  const { p, q, game, foe, attack } = gunScenario(blastshotPump, incendiaryShot, "3qu7d6sopo-a1", {
    gun: blastshotPump,
    opponent: { field: [giantTortoise] },
  });
  const turtle = q.card(giantTortoise);
  attack();
  for (let step = 0; step < 24 && !game.state.decision; step++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(wait.kind);
    game.player(wait.playerId).pass();
  }
  const saved = resumeScenario(game);
  answerDecision(saved.game, "resolve-effect-choice", [turtle.objectId]);
  for (let step = 0; step < 48 && saved.game.state.combat; step++) {
    const d = saved.game.state.decision;
    if (d?.kind === "order-triggered-abilities")
      answerDecision(saved.game, d.kind, d.pendingTriggerIds);
    else {
      const wait = saved.game.waitState();
      if (wait.kind !== "opportunity") throw new Error(wait.kind);
      saved.game.player(wait.playerId).pass();
    }
  }
  expect(saved.game.state.combat).toBeNull();
  for (const target of [turtle, foe]) expect(saved.game.markedDamage(target.objectId)).toBe(5);
  expect(p.id).toBe(saved.p.id);
});
it("copies the adjusted damage if prevention happens first", () => {
  const { game, p, q, foe, attack } = gunScenario(blastshotPump, steelSlug, "ao8bki6fxx-a2", {
    gun: blastshotPump,
    opponent: { field: [giantTortoise], hand: [aeneanWard, ...copies(1)] },
  });
  const turtle = q.card(giantTortoise);
  p.pass();
  q.activate(aeneanWard, {
    targets: { "target-1": [foe.objectId] },
    reservePayment: [{ kind: "card", cardId: q.card(woodlandSquirrels).objectId }],
  });
  passEffectsStack(game);
  attack();
  for (let step = 0; step < 24 && !game.state.decision; step++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(wait.kind);
    game.player(wait.playerId).pass();
  }
  const order = currentDecision(game);
  if (order?.kind !== "choose-replacement" || order.mode !== "order")
    throw new Error("Missing replacement order");
  expect(order.candidateIds).toHaveLength(2);
  const amounts = order.candidateIds.map((candidate) => {
    const saved = resumeScenario(game);
    answerDecision(saved.game, "choose-replacement", candidate);
    answerDecision(saved.game, "resolve-effect-choice", [turtle.objectId]);
    saved.game.resolveCombatWithoutRetaliation();
    expect(saved.object(foe).damage).toBe(2);
    return saved.game.markedDamage(turtle.objectId);
  });
  expect(amounts.sort()).toEqual([2, 4]);
});
