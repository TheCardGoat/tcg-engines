import { floodborneSwing } from "../../RDO/attacks/floodborne-swing.ts";
import { passEffectsStack, declareResolvedAttack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { lostPromises } from "./lost-promises.ts";
import { it, expect } from "vitest";

/** @covers gN8uFKSip0-a2 */
for (const small of [true, false])
  it(`deals three to the attacker and ends combat, lethal=${small}`, () => {
    const attacker = small ? blitzMage : giantTortoise;
    const { game, p, q, pay, object } = cardScenario(lostPromises, {
      name: "Alice",
      reserve: 2,
      firstPlayer: "playerTwo",
      zones: { hand: [lostPromises] },
      opponent: { field: [attacker, woodlandSquirrels] },
    });
    const hero = p.zone("field")[0]!,
      target = q.card(attacker);
    q.declareAttack(target, hero);
    q.pass();
    const play = (id: typeof hero.objectId) =>
      p.activate(lostPromises, { reservePayment: pay(2), targets: { "target-1": [id] } });
    expect(() => play(q.card(woodlandSquirrels).objectId)).toThrow();
    play(target.objectId);
    passEffectsStack(game);
    expect(game.state.combat).toBeNull();
    expect(object(hero).damage).toBe(0);
    if (small) expect(object(target).zone).toBe("graveyard");
    else expect(game.markedDamage(target.objectId)).toBe(3);
  });

/** @covers gN8uFKSip0-a1 */
for (const branch of ["defending", "ally defending", "other lineage", "five cards", "intent"])
  it(`requires defending Alice and six banished cards to activate from memory, ${branch}`, () => {
    const { game, p, q, object, pay } = cardScenario(lostPromises, {
      name: branch === "other lineage" ? "Other" : "Alice",
      reserve: 2,
      firstPlayer: "playerTwo",
      zones: {
        field: [giantTortoise],
        memory: [lostPromises],
        graveyard: copies(branch === "five cards" ? 5 : 7),
      },
      opponent: {
        field: [giantTortoise],
        hand: [floodborneSwing, ...copies(2)],
        graveyard: [blitzMage],
      },
    });
    const hero = p.zone("field")[0]!,
      source = p.card(lostPromises),
      foe = q.zone("field")[0]!,
      intent = q.card(floodborneSwing),
      target = branch === "intent" ? foe : q.card(giantTortoise);
    if (branch === "intent") {
      q.activate(intent, {
        attackAttackerId: foe.objectId,
        reservePayment: q
          .cards(woodlandSquirrels)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
      declareResolvedAttack(game, foe.objectId, hero.objectId, "Defend with Alice");
      expect(object(intent).zone).toBe("intent");
    } else q.declareAttack(target, branch === "ally defending" ? p.card(giantTortoise) : hero);
    q.pass();
    const grave = p.zone("graveyard").map((c) => c.objectId),
      targets = { "target-1": [target.objectId] };
    const before = game.state;
    for (const selected of [
      grave.slice(0, 5),
      [...grave.slice(0, 5), q.card(blitzMage).objectId],
      grave.slice(0, 7),
    ]) {
      expect(() => p.activate(source, { costSelections: [selected], targets })).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(() => p.activate(source, { reservePayment: pay(2), targets })).toThrow();
    const cast = () => p.activate(source, { costSelections: [grave.slice(0, 6)], targets });
    if (branch !== "defending" && branch !== "intent") {
      expect(cast).toThrow();
      expect(game.state).toEqual(before);
      return;
    }
    cast();
    expect(p.zone("banishment")).toHaveLength(6);
    expect(p.zone("hand")).toHaveLength(2);
    expect(game.markedDamage(target.objectId)).toBe(0);
    passEffectsStack(game);
    expect(game.markedDamage(target.objectId)).toBe(3);
    expect(game.state.combat).toBeNull();
    expect(object(hero).damage).toBe(0);
    if (branch === "intent") expect(object(intent).zone).toBe("graveyard");
  });
