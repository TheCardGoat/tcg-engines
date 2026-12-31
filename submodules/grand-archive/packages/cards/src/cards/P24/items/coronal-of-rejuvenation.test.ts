import { describe, expect, it } from "vitest";
import { previewGrandArchiveMaterialization } from "@tcg/grand-archive-engine/simulator";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { invokeDominance } from "../../DOA/actions/invoke-dominance.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { steadyVerse } from "../../FTC/actions/steady-verse.ts";
import { fastCure } from "../../P23/actions/fast-cure.ts";
import { coronalOfRejuvenation } from "./coronal-of-rejuvenation.ts";

/** @covers uvgflagxbb-a1 */
/** @covers uvgflagxbb-a2 */
/** @covers uvgflagxbb-a3 */
for (const branch of ["none", "one", "both", "decline"] as const) {
  it(`requires a preserved card and can play its payment or a Spell it banished, ${branch}`, () => {
    const { game, p, q, object, pay } = cardScenario(coronalOfRejuvenation, {
      reserve: 3,
      matching: false,
      zones: {
        "material-deck": [coronalOfRejuvenation, trainingSword],
        hand: [invokeDominance],
        graveyard: [sparkAlight, fastCure, steadyVerse],
        banishment: [sparkAlight],
        "main-deck": copies(5),
      },
      opponent: { "main-deck": copies(5) },
    });
    const spell = p.card(sparkAlight, { zone: "graveyard" }),
      other = p.card(sparkAlight, { zone: "banishment" });
    const preserved = p.card(invokeDominance);
    p.activate(preserved, { reservePayment: pay(1) });
    passEffectsStack(game);
    expect(object(preserved).states.has("preserved")).toBe(true);
    for (let i = 0; i < 100; i++) {
      const wait = game.waitState();
      if (wait.kind === "materialization-choice") {
        if (wait.playerId === p.id) break;
        q.execute({ move: "skip-materialization" });
      } else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
      else throw new Error("Cannot advance to Materialize");
    }
    const before = game.state;
    for (const ids of [[], [p.card(trainingSword).objectId]]) {
      expect(() => p.materialize(coronalOfRejuvenation, { costSelections: [ids] })).toThrow();
      expect(game.state).toEqual(before);
    }
    p.materialize(coronalOfRejuvenation, { costSelections: [[preserved.objectId]] });
    expect(object(preserved).zone).toBe("banishment");
    expect(object(spell).zone).toBe("graveyard");
    passEffectsStack(game);
    expect(() =>
      answerDecision(game, "resolve-effect-choice", [p.card(steadyVerse).objectId]),
    ).toThrow();
    answerDecision(
      game,
      "resolve-effect-choice",
      branch === "none"
        ? []
        : [spell.objectId, ...(branch === "both" ? [p.card(fastCure).objectId] : [])],
    );
    passEffectsStack(game);
    expect(object(spell).zone).toBe(branch === "none" ? "graveyard" : "banishment");
    expect(object(p.card(fastCure)).zone).toBe(branch === "both" ? "banishment" : "graveyard");
    expect(() => p.activateAbility(coronalOfRejuvenation, "uvgflagxbb-a3")).toThrow();
    advanceToMain(game, p.id);
    p.activateAbility(coronalOfRejuvenation, "uvgflagxbb-a3");
    passEffectsStack(game);
    const beforeChoice = game.state;
    expect(() => answerDecision(game, "resolve-effect-choice", [other.objectId])).toThrow();
    expect(game.state).toEqual(beforeChoice);
    if (branch === "none") {
      // The materialization payment is still linked when On Enter banishes no Spells.
      answerDecision(game, "resolve-effect-choice", [preserved.objectId]);
      const restored = resumeScenario(game);
      answerDecision(restored.game, "announce-effect-activation", {
        reservePayment: restored.pay(1),
      });
      passEffectsStack(restored.game);
      expect(restored.object(preserved).zone).toBe("material-deck");
      expect(restored.object(preserved).states.has("preserved")).toBe(true);
      expect(restored.object(spell).zone).toBe("graveyard");
      expect(restored.object(other).zone).toBe("banishment");
      expect(restored.game.state.decision).toBeNull();
      return;
    }
    answerDecision(game, "resolve-effect-choice", [spell.objectId]);
    const restored = resumeScenario(game);
    const enemy = q.zone("field")[0]!;
    expect(() => answerDecision(restored.game, "announce-effect-activation", {})).toThrow();
    answerDecision(
      restored.game,
      "announce-effect-activation",
      branch === "decline"
        ? false
        : {
            reservePayment: restored.pay(2),
            targets: { "target-1": [enemy.objectId] },
          },
    );
    passEffectsStack(restored.game);
    expect(restored.object(enemy).damage).toBe(branch === "decline" ? 0 : 2);
    expect(restored.object(spell).zone).toBe(branch === "decline" ? "banishment" : "graveyard");
    expect(restored.object(other).zone).toBe("banishment");
    expect(restored.object(p.card(coronalOfRejuvenation)).states.has("rested")).toBe(true);
  });
}

// https://api.gatcg.com/cards/coronal-of-rejuvenation (2024-10-10) includes the
// preserved card, used Floating Memory, and the card paid from memory.
function setup(actor: string, floating: boolean) {
  const other = actor === "p1" ? "p2" : "p1";
  const champion = enableAllTestElements(
    createClassBonusTestChampion(coronalOfRejuvenation, false, "activation-discount"),
  );
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: actor,
      champion,
      zones: {
        hand: [invokeDominance, ...Array.from({ length: 6 }, () => woodlandSquirrels)],
        "material-deck": [coronalOfRejuvenation, trainingSword],
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
        graveyard: [sparkAlight, waterBarrier, woodlandSquirrels, favorableWinds],
        banishment: [sparkAlight],
        memory: [woodlandSquirrels],
      },
    },
    playerTwo: {
      id: other,
      champion,
      zones: {
        graveyard: [sparkAlight],
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    },
  });
  const p = game.player(actor);
  const coronal = p.card(coronalOfRejuvenation);
  const preserved = p.card(invokeDominance);
  const wind = p.card(favorableWinds);
  p.activate(preserved, {
    reservePayment: [
      {
        kind: "card",
        cardId: p.zone("hand").find((c) => c.objectId !== preserved.objectId)!.objectId,
      },
    ],
  });
  passEffectsStack(game);
  expect(game.state.objects[preserved.objectId]?.states.has("preserved")).toBe(true);
  for (let i = 0; i < 64; i++) {
    const wait = game.waitState();
    if (wait.kind === "materialization-choice") {
      if (wait.playerId === p.id) break;
      game.player(wait.playerId).execute({ move: "skip-materialization" });
    } else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
    else throw new Error(`Unexpected ${wait.kind}`);
  }
  expect(game.waitState()).toMatchObject({ kind: "materialization-choice", playerId: p.id });
  const payment = {
    floatingMemoryCardIds: floating ? [wind.objectId] : [],
    costSelections: [[preserved.objectId]],
  };
  return { game, coronal, preserved, wind, payment, other, champion };
}

describe("Coronal of Rejuvenation", () => {
  for (const actor of ["p1", "p2"]) {
    for (const floating of [false, true]) {
      it(`${actor}: previews exactly one preserved card, floating=${floating}`, () => {
        const { game, coronal, preserved, payment } = setup(actor, floating);
        const p = game.player(actor);
        const preview = (complete: boolean) =>
          previewGrandArchiveMaterialization(game.program, game.state, {
            playerId: p.id,
            expectedStateVersion: game.state.stateVersion,
            command: {
              move: "materialize",
              cardId: coronal.objectId,
              floatingMemoryCardIds: payment.floatingMemoryCardIds,
              ...(complete ? { costSelections: payment.costSelections } : {}),
            },
            ...(!floating ? { confirmedMemoryAmount: 1 } : {}),
          });
        const before = structuredClone(game.state);
        const pending = preview(false);
        expect(pending.status, JSON.stringify(pending)).toBe("incomplete");
        expect(pending.paymentSteps.at(-1)).toMatchObject({
          kind: "cost-selection",
          candidateIds: [preserved.objectId],
          minimum: 1,
          maximum: 1,
        });
        const ready = preview(true);
        expect(ready.status, JSON.stringify(ready)).toBe("ready");
        expect(game.state).toEqual(before);
        if (ready.status !== "ready") throw new Error("Missing command");
        p.execute(ready.command);
        expect(game.state.objects[preserved.objectId]?.zone).toBe("banishment");
      });
    }
    for (const source of ["memory", "floating", "preserved", "spell", "decline"] as const) {
      it(`${actor}: pays materialization costs and uses only its own banished cards, ${source}`, () => {
        const { game, coronal, preserved, wind, payment, other, champion } = setup(
          actor,
          source === "floating",
        );
        const p = game.player(actor);
        const spell = p.card(sparkAlight, { zone: "graveyard" });
        const second = p.card(waterBarrier);
        const unrelated = p.card(sparkAlight, { zone: "banishment" });
        const memory = p.zone("memory");
        const before = game.state;
        for (const invalid of [
          [],
          [p.card(trainingSword).objectId],
          [preserved.objectId, preserved.objectId],
        ]) {
          expect(() => p.materialize(coronal, { ...payment, costSelections: [invalid] })).toThrow();
          expect(game.state).toEqual(before);
        }
        p.materialize(coronal, payment);
        const paid =
          source === "floating"
            ? wind
            : memory.find((c) => game.state.objects[c.objectId]?.zone === "banishment")!;
        expect(game.state.objects[paid.objectId]?.zone).toBe("banishment");
        expect(game.state.objects[preserved.objectId]?.zone).toBe("banishment");
        expect(game.state.objects[coronal.objectId]?.zone).toBe("effects-stack");
        for (const ref of [paid, preserved]) {
          expect(game.state.objects[ref.objectId]?.banishedBy).toEqual({
            sourceId: coronal.objectId,
            sourceIncarnation: game.state.objects[coronal.objectId]!.incarnation,
          });
        }
        passEffectsStack(game);
        const selection = game.state;
        for (const invalid of [
          [p.card(woodlandSquirrels, { zone: "graveyard" }).objectId],
          [game.player(other).card(sparkAlight).objectId],
          [spell.objectId, spell.objectId],
        ]) {
          expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
          expect(game.state).toEqual(selection);
        }
        const chosen =
          source === "decline"
            ? []
            : source === "spell"
              ? [spell.objectId, second.objectId]
              : [spell.objectId];
        answerDecision(game, "resolve-effect-choice", chosen);
        passEffectsStack(game);
        for (const ref of [spell, second])
          expect(game.state.objects[ref.objectId]?.zone).toBe(
            chosen.includes(ref.objectId) ? "banishment" : "graveyard",
          );
        advanceToMain(game, p.id);
        for (const ref of [paid, preserved]) {
          expect(game.state.objects[ref.objectId]?.banishedBy).toEqual({
            sourceId: coronal.objectId,
            sourceIncarnation: game.state.objects[coronal.objectId]!.incarnation,
          });
        }
        // The slow ability cannot be activated in response to an ally.
        const responding = restoreImbuedEntry(game);
        const active = responding.player(actor);
        active.activate(active.cards(woodlandSquirrels, { zone: "hand" })[0]!);
        expect(responding.state.opportunity?.holderId).toBe(active.id);
        const busy = responding.state;
        expect(() => active.activateAbility(coronal, "uvgflagxbb-a3")).toThrow();
        expect(responding.state).toEqual(busy);
        const restored = restoreImbuedEntry(game);
        const owner = restored.player(actor);
        owner.activateAbility(coronal, "uvgflagxbb-a3");
        expect(restored.state.objects[coronal.objectId]?.states.has("rested")).toBe(true);
        passEffectsStack(restored);
        const selected = source === "preserved" ? preserved : source === "spell" ? spell : paid;
        const beforePlay = restored.state;
        expect(() =>
          answerDecision(restored, "resolve-effect-choice", [unrelated.objectId]),
        ).toThrow();
        expect(restored.state).toEqual(beforePlay);
        answerDecision(
          restored,
          "resolve-effect-choice",
          source === "decline" ? [] : [selected.objectId],
        );
        if (source !== "decline") {
          const cost =
            source === "memory" ? 0 : source === "preserved" ? 1 : source === "floating" ? 1 : 2;
          const target = restored.player(other).card(champion);
          const reservePayment = owner
            .zone("hand")
            .slice(0, cost)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          if (cost > 0) {
            const pending = restored.state;
            expect(() => answerDecision(restored, "announce-effect-activation", {})).toThrow();
            expect(restored.state).toEqual(pending);
          }
          answerDecision(restored, "announce-effect-activation", {
            reservePayment,
            ...(source === "spell" ? { targets: { "target-1": [target.objectId] } } : {}),
          });
          passEffectsStack(restored);
          expect(restored.state.objects[selected.objectId]?.zone).toBe(
            source === "preserved" ? "material-deck" : source === "memory" ? "field" : "graveyard",
          );
          if (source === "spell") expect(restored.state.objects[target.objectId]?.damage).toBe(2);
        }
        expect(restored.state.objects[unrelated.objectId]?.zone).toBe("banishment");
        expect(restored.state.decision).toBeNull();
        expect(restored.state.stack).toHaveLength(0);
      });
    }
  }
});
