import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  type GrandArchiveObjectId,
  deriveGrandArchiveNumericProperty,
} from "@tcg/grand-archive-engine/runtime";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { shuangJiOfSacrifice } from "./shuang-ji-of-sacrifice.ts";
import { potionOfHealing } from "../../ALC/items/potion-of-healing.ts";
import { clericRobes } from "../items/cleric-robes.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { crimsonRupture } from "../../RDO/actions/crimson-rupture.ts";

function fixture(actor = "p1", matching = true, entry = false) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(shuangJiOfSacrifice, matching, "activation-discount"),
  );
  const owner = {
    id: actor,
    champion,
    zones: {
      field: [
        potionOfHealing,
        potionOfHealing,
        clericRobes,
        ...(entry ? [] : [shuangJiOfSacrifice]),
      ],
      "material-deck": entry ? [shuangJiOfSacrifice] : [],
      memory: [woodlandSquirrels],
      hand: [
        ...Array.from({ length: 10 }, () => fireball),
        ...Array.from({ length: 42 }, () => woodlandSquirrels),
      ],
      "main-deck": Array.from({ length: 12 }, () => woodlandSquirrels),
    },
  };
  const target = actor === "p1" ? "p2" : "p1";
  const foe = {
    id: target,
    champion,
    zones: {
      hand: [crimsonRupture, ...Array.from({ length: 6 }, () => woodlandSquirrels)],
      "main-deck": Array.from({ length: 12 }, () => woodlandSquirrels),
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    phase: entry ? "materialize" : "main",
    playerOne: actor === "p1" ? owner : foe,
    playerTwo: actor === "p1" ? foe : owner,
  });
  const p = game.player(actor),
    q = game.player(target);
  return {
    game,
    p,
    q,
    source: p.card(shuangJiOfSacrifice),
    hero: p.card(champion),
    foe: q.card(champion),
    actor,
    target,
  };
}
function pay(game: GrandArchiveTestEngine, actor: string, n: number) {
  return game
    .player(actor)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, n)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function power(game: GrandArchiveTestEngine, actor: string) {
  const p = game.player(actor);
  return deriveGrandArchiveNumericProperty(
    game.state.objects[p.card(shuangJiOfSacrifice).objectId]!,
    "power",
    { program: game.program, state: game.state, controllerId: p.id, bindings: {} },
  );
}
function ping(game: GrandArchiveTestEngine, actor: string, targetId: GrandArchiveObjectId) {
  const p = game.player(actor);
  p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
    reservePayment: pay(game, actor, 4),
    targets: { "target-1": [targetId] },
  });
  passEffectsStack(game);
}

/** @covers y1tyo32voa-a1 */
describe("Shuang Ji of Sacrifice — continuously counts champion damage", () => {
  for (const actor of ["p1", "p2"])
    for (const matching of [false, true])
      it(`${actor}, class=${matching}: follows damage and recovery thresholds, including restored combat`, () => {
        const { game, p, hero, foe, source, target } = fixture(actor, matching);
        expect(power(game, actor)).toBe(1);
        for (let damage = 1; damage <= 10; damage++) {
          ping(game, actor, hero.objectId);
          expect(game.markedDamage(hero.objectId)).toBe(damage);
          expect(power(game, actor)).toBe(1 + (matching ? Math.floor(damage / 5) : 0));
        }
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          current.player(actor).declareAttack(hero, foe, { weaponIds: [source.objectId] });
          current.resolveCombatWithoutRetaliation();
          expect(current.markedDamage(foe.objectId)).toBe(matching ? 3 : 1);
          advanceToMain(current, target);
          expect(power(current, actor)).toBe(matching ? 3 : 1);
          advanceToMain(current, actor);
          for (const damage of [5, 0]) {
            current
              .player(actor)
              .activateAbility(
                current.player(actor).cards(potionOfHealing, { zone: "field" })[0]!,
                "qtb31x97n2-a2",
              );
            passEffectsStack(current);
            expect(current.markedDamage(hero.objectId)).toBe(damage);
            expect(power(current, actor)).toBe(1 + (matching ? Math.floor(damage / 5) : 0));
          }
          current.player(actor).declareAttack(hero, foe, { weaponIds: [source.objectId] });
          current.resolveCombatWithoutRetaliation();
          expect(current.markedDamage(foe.objectId)).toBe(matching ? 4 : 2);
          expect(current.state.objects[source.objectId]!.counters.durability).toBe(1);
        }
        expect(copy.state).toEqual(game.state);
      });
});

/** @covers y1tyo32voa-a2 */
describe("Shuang Ji of Sacrifice — optional unpreventable entry damage and draw", () => {
  for (const actor of ["p1", "p2"])
    for (const matching of [false, true])
      for (const accept of [false, true])
        it(`${actor}, class=${matching}, accept=${accept}: optional choice belongs to controller and restores`, () => {
          const { game, p, q, source, hero } = fixture(actor, matching, true);
          p.execute({ move: "materialize", cardId: source.objectId });
          passEffectsStack(game);
          const decision = game.state.decision;
          if (decision?.kind !== "resolve-optional-effect")
            throw new Error("Expected optional entry choice");
          expect(decision.playerId).toBe(p.id);
          const before = structuredClone(game.state);
          expect(() =>
            q.execute({
              move: "answer-decision",
              decisionId: decision.id,
              stateVersion: decision.stateVersion,
              answer: accept,
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          const hand = p.zone("hand").length,
            copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            answerDecision(current, "resolve-optional-effect", accept);
            passEffectsStack(current);
            expect(current.markedDamage(hero.objectId)).toBe(accept ? 5 : 0);
            expect(current.player(actor).zone("hand")).toHaveLength(hand + (accept ? 1 : 0));
            expect(current.player(actor).zone("main-deck")).toHaveLength(12 - (accept ? 1 : 0));
            expect(current.state.objects[source.objectId]?.zone).toBe("field");
            expect(power(current, actor)).toBe(accept && matching ? 2 : 1);
            const after = structuredClone(current.state);
            expect(() =>
              current.player(actor).execute({
                move: "answer-decision",
                decisionId: decision.id,
                stateVersion: decision.stateVersion,
                answer: accept,
              }),
            ).toThrow();
            expect(current.state).toEqual(after);
          }
          expect(copy.state).toEqual(game.state);
        });
  it("unpreventable entry damage leaves a prevention shield for the next ordinary damage", () => {
    const { game, p, source, hero } = fixture("p1", true, true);
    p.execute({ move: "materialize", cardId: source.objectId });
    resolveEntryTop(game);
    p.activateAbility(clericRobes, "pv4n1n3gyg-a2", { reservePayment: pay(game, "p1", 1) });
    resolveEntryTop(game);
    passEffectsStack(game);
    const hand = p.zone("hand").length;
    answerDecision(game, "resolve-optional-effect", true);
    passEffectsStack(game);
    expect(game.markedDamage(hero.objectId)).toBe(5);
    expect(p.zone("hand")).toHaveLength(hand + 1);
    advanceToMain(game, "p1");
    ping(game, "p1", hero.objectId);
    expect(game.markedDamage(hero.objectId)).toBe(5);
  });
  it("source destruction in response does not cancel the independent entry damage and draw", () => {
    const { game, p, q, source, hero } = fixture("p1", true, true);
    p.execute({ move: "materialize", cardId: source.objectId });
    resolveEntryTop(game);
    p.pass();
    q.activate(crimsonRupture, {
      reservePayment: pay(game, "p2", 3),
      targets: { "target-1": [source.objectId] },
    });
    resolveEntryTop(game);
    expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
    passEffectsStack(game);
    const hand = p.zone("hand").length,
      copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      answerDecision(current, "resolve-optional-effect", true);
      passEffectsStack(current);
      expect(current.markedDamage(hero.objectId)).toBe(5);
      expect(current.player("p1").zone("hand")).toHaveLength(hand + 1);
    }
    expect(copy.state).toEqual(game.state);
  });
});
