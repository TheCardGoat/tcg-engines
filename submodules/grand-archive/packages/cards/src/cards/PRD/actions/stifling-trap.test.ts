import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "@tcg/grand-archive-engine/simulator";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { stiflingTrap } from "./stifling-trap.ts";
import { elucidatePlans } from "../../RDO/actions/elucidate-plans.ts";
import { insigniaOfTheCorhazi } from "../../PRXY/items/insignia-of-the-corhazi.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { clumsyApprentice } from "../../P22/allies/clumsy-apprentice.ts";
import { winblessLookout } from "../../MRC/allies/winbless-lookout.ts";

function fixture(actor = "p1", matching = true) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(stiflingTrap, matching, "activation-discount"),
  );
  const foe = enableAllTestElements(
    createClassBonusTestChampion(stiflingTrap, true, "activation-discount"),
  );
  const opponent = actor === "p1" ? "p2" : "p1";
  const owner = {
    id: actor,
    champion,
    zones: {
      field: [insigniaOfTheCorhazi, giantTortoise],
      memory: [stiflingTrap],
      hand: [stiflingTrap, elucidatePlans, ...Array.from({ length: 12 }, () => woodlandSquirrels)],
      "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
    },
  };
  const target = {
    id: opponent,
    champion: foe,
    zones: {
      field: [giantTortoise],
      hand: [
        clumsyApprentice,
        winblessLookout,
        ...Array.from({ length: 8 }, () => woodlandSquirrels),
      ],
      "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    playerOne: actor === "p1" ? owner : target,
    playerTwo: actor === "p1" ? target : owner,
  });
  const p = game.player(actor),
    q = game.player(opponent);
  return {
    game,
    p,
    q,
    actor,
    opponent,
    hero: p.card(champion),
    foe: q.card(foe),
    source: p.card(stiflingTrap, { zone: "memory" }),
  };
}
function pay(game: GrandArchiveTestEngine, actor: string, n: number) {
  return game
    .player(actor)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, n)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function prepare(game: GrandArchiveTestEngine, actor: string, n: number) {
  const p = game.player(actor);
  if (n >= 2) {
    p.activate(elucidatePlans, { reservePayment: pay(game, actor, 2) });
    passEffectsStack(game);
  }
  if (n % 2) {
    p.activateAbility(insigniaOfTheCorhazi, "52u81v4c0z-a1", {
      reservePayment: pay(game, actor, 3),
    });
    passEffectsStack(game);
  }
}
/** @covers z5exbwdp7q-a1
 * @covers z5exbwdp7q-a2
 */
describe("Stifling Trap — memory payment and entry negation", () => {
  for (const actor of ["p1", "p2"])
    for (const ally of [clumsyApprentice, winblessLookout])
      it(`${actor}: pays two counters and negates all pending ${ally.slug} entry triggers`, () => {
        const { game, p, q, hero, foe, source, opponent } = fixture(actor);
        prepare(game, actor, 3);
        advanceToMain(game, opponent);
        const victim = q.card(ally, { zone: "hand" });
        q.activate(victim, { reservePayment: pay(game, opponent, 2) });
        resolveEntryTop(game);
        if (game.state.decision?.kind === "order-triggered-abilities")
          answerDecision(game, "order-triggered-abilities", game.state.decision.pendingTriggerIds);
        const entries = game.state.stack.filter(
          (s) => s.kind === "triggered-ability" && s.sourceId === victim.objectId,
        );
        expect(entries).toHaveLength(ally === winblessLookout ? 2 : 1);
        q.pass();
        const command = {
          move: "activate-card",
          cardId: source.objectId,
          targets: { "target-1": [victim.objectId] },
        } as const;
        const before = structuredClone(game.state);
        expect(
          listGrandArchiveCardActivationOrigins(game.program, game.state, p.id).some(
            (o) => o.command.cardId === source.objectId,
          ),
        ).toBe(true);
        const ready = previewGrandArchiveCardActivation(game.program, game.state, {
          playerId: p.id,
          expectedStateVersion: game.state.stateVersion,
          command,
        });
        expect(ready.status, JSON.stringify(ready)).toBe("ready");
        expect(game.state).toEqual(before);
        const hand = q.zone("hand").length,
          deck = q.zone("main-deck").length,
          copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          current.player(actor).execute(command);
          expect(current.state.objects[hero.objectId]!.counters.preparation).toBe(1);
          expect(current.markedDamage(victim.objectId)).toBe(0);
          resolveEntryTop(current);
          expect(
            current.state.stack
              .filter((s) => entries.some((e) => e.id === s.id))
              .every((s) => s.negated),
          ).toBe(true);
          passEffectsStack(current);
          expect(current.state.decision).toBeNull();
          expect(current.state.stack).toHaveLength(0);
          expect(current.player(opponent).zone("hand")).toHaveLength(hand);
          expect(current.player(opponent).zone("main-deck")).toHaveLength(deck);
          expect(current.markedDamage(foe.objectId)).toBe(0);
          expect(current.state.objects[foe.objectId]!.counters.preparation ?? 0).toBe(0);
          expect(current.state.objects[victim.objectId]?.zone).toBe(
            ally === clumsyApprentice ? "graveyard" : "field",
          );
          if (ally === winblessLookout) expect(current.markedDamage(victim.objectId)).toBe(2);
          expect(current.state.objects[source.objectId]?.zone).toBe("graveyard");
        }
        expect(copy.state).toEqual(game.state);
      });
  for (const matching of [false, true])
    for (const counters of [0, 1, 2])
      for (const ownTurn of [false, true])
        it(`memory restriction class=${matching}, counters=${counters}, ownTurn=${ownTurn}`, () => {
          const { game, p, q, hero, source, opponent } = fixture("p1", matching);
          prepare(game, "p1", counters);
          if (!ownTurn) {
            advanceToMain(game, opponent);
            q.pass();
          }
          const target = q.card(giantTortoise);
          const command = {
            move: "activate-card",
            cardId: source.objectId,
            targets: { "target-1": [target.objectId] },
          } as const;
          const before = structuredClone(game.state);
          if (!matching || counters < 2 || ownTurn) {
            expect(() => p.execute(command)).toThrow();
            expect(game.state).toEqual(before);
          } else {
            p.execute(command);
            expect(game.state.objects[hero.objectId]!.counters.preparation ?? 0).toBe(0);
            passEffectsStack(game);
            expect(game.markedDamage(target.objectId)).toBe(2);
          }
        });
  for (const matching of [false, true])
    for (const ownTurn of [false, true])
      it(`ordinary hand activation pays reserve only: class=${matching}, ownTurn=${ownTurn}`, () => {
        const { game, p, q, hero, opponent } = fixture("p1", matching);
        prepare(game, "p1", 2);
        if (!ownTurn) {
          advanceToMain(game, opponent);
          q.pass();
        }
        const source = p.card(stiflingTrap, { zone: "hand" }),
          target = q.card(giantTortoise);
        const before = structuredClone(game.state);
        expect(() => p.activate(source, { targets: { "target-1": [target.objectId] } })).toThrow();
        expect(game.state).toEqual(before);
        p.activate(source, {
          reservePayment: pay(game, "p1", 2),
          targets: { "target-1": [target.objectId] },
        });
        passEffectsStack(game);
        expect(game.state.objects[hero.objectId]!.counters.preparation).toBe(2);
        expect(game.markedDamage(target.objectId)).toBe(2);
        expect(game.state.decision).toBeNull();
      });
  it("does not negate a different ally's pending entry trigger", () => {
    const { game, p, q, foe, source, opponent } = fixture();
    prepare(game, "p1", 2);
    advanceToMain(game, opponent);
    q.activate(clumsyApprentice, { reservePayment: pay(game, opponent, 2) });
    resolveEntryTop(game);
    expect(game.state.stack).toHaveLength(1);
    const hand = q.zone("hand").length;
    q.pass();
    const target = q.card(giantTortoise);
    p.activate(source, { targets: { "target-1": [target.objectId] } });
    passEffectsStack(game);
    expect(game.markedDamage(target.objectId)).toBe(2);
    expect(game.markedDamage(foe.objectId)).toBe(2);
    expect(q.zone("hand")).toHaveLength(hand + 1);
    expect(game.state.decision).toBeNull();
  });
  it("rejects champions, missing/excess targets and forged payment, then can target a friendly ally", () => {
    const { game, p, q, hero, source, opponent } = fixture();
    prepare(game, "p1", 2);
    advanceToMain(game, opponent);
    q.pass();
    const target = p.card(giantTortoise),
      before = structuredClone(game.state);
    for (const ids of [
      [],
      [hero.objectId],
      [target.objectId, q.card(giantTortoise).objectId],
      [p.card(elucidatePlans, { zone: "graveyard" }).objectId],
    ]) {
      expect(() => p.activate(source, { targets: { "target-1": ids } })).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(() =>
      p.activate(source, {
        reservePayment: pay(game, "p1", 2),
        targets: { "target-1": [target.objectId] },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    p.activate(source, { targets: { "target-1": [target.objectId] } });
    passEffectsStack(game);
    expect(game.markedDamage(target.objectId)).toBe(2);
  });
});
