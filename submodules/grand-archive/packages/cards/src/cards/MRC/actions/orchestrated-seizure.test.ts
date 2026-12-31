import { describe, expect, it } from "vitest";
import { previewGrandArchiveMaterialization } from "@tcg/grand-archive-engine/simulator";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import {
  createClassBonusTestChampion,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import {
  advanceToMain,
  advanceToPhase,
  answerDecision,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { activateFromBanishment } from "../../../testing/mandatory-activation.ts";
import { provePhaseRestrictedAction } from "../../../testing/phase-restricted-action.ts";
import { squirrelPayment } from "../../../testing/squirrel-payment.ts";
import { repellingPalmblast } from "../../ALC/actions/repelling-palmblast.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { galedErasure } from "../../DTR/actions/galed-erasure.ts";
import { scatterEssence } from "../../FTC/actions/scatter-essence.ts";
import { welcomeMerriment } from "../../PRD/actions/welcome-merriment.ts";
import { beseechTheWinds } from "../../DOA/actions/beseech-the-winds.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { sealedBladeDoa } from "../../DOA/weapons/sealed-blade-doa.ts";
import { fastCure } from "../../P23/actions/fast-cure.ts";
import { batteryCoreX } from "../../PRD/items/battery-core-x.ts";
import { orchestratedSeizure } from "./orchestrated-seizure.ts";

/** @covers pwscn0esog-a1 */
describe("orchestratedSeizure activation phase", () => {
  provePhaseRestrictedAction(orchestratedSeizure, "end", false, "none");
});

/** @covers pwscn0esog-a2 */
const memoryProbe: GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> = {
  canonicalId: "memory-phase-probe",
  slug: "memory-phase-probe",
  definitionKind: "card",
  layout: {
    kind: "single-faced",
    face: {
      ...requireSingleFace(batteryCoreX),
      id: "memory-phase-probe:face:default",
      catalogId: "memory-phase-probe",
      abilities: [
        {
          id: "memory-phase-probe-a1",
          kind: "activated",
          activation: "ability",
          cost: { kind: "pay-memory", amount: 1 },
          text: "Pay one memory",
          effect: { kind: "no-op" },
        },
      ],
    },
  },
};

for (const use of [true, false])
  it(`permits only opposing Floating Memory in the next materialize phase, used=${use}`, () => {
    const { p, q, game, object, pay } = cardScenario(orchestratedSeizure, {
      firstPlayer: "playerTwo",
      reserve: 3,
      zones: {
        hand: [orchestratedSeizure],
        graveyard: [fastCure],
        "main-deck": copies(4),
        field: [memoryProbe],
        "material-deck": [batteryCoreX],
      },
      opponent: { graveyard: [fastCure, blitzMage], "main-deck": copies(5) },
    });
    advanceToPhase(game, q.id, "end");
    q.pass();
    p.activate(orchestratedSeizure, { reservePayment: pay(3) });
    passEffectsStack(game);
    const target = p.card(batteryCoreX),
      other = q.card(fastCure),
      mine = p.card(fastCure),
      wrong = q.card(blitzMage);
    const rule = game.state.ruleModifications.find(
      (r) => r.effect.mode === "payment-contribution",
    )!;
    const contribution = (ref: typeof other) => ({
      paymentContributions: [{ ruleId: `instance:${rule.id}`, paymentSourceIds: [ref.objectId] }],
    });
    const wait = game.waitState();
    if (wait.kind === "opportunity" && wait.playerId === q.id) q.pass();
    expect(game.state.turn.phase).toBe("end");
    const early = game.state;
    expect(() =>
      p.activateAbility(p.card(memoryProbe), "memory-phase-probe-a1", contribution(other)),
    ).toThrow(/contribution/iu);
    expect(game.state).toEqual(early);
    advanceToPhase(game, p.id, "materialize");
    const before = game.state;
    for (const invalid of [mine, wrong])
      expect(() => p.materialize(target, contribution(invalid))).toThrow();
    expect(game.state).toEqual(before);
    expect(
      p
        .legalCommands()
        .some(
          ({ command: c }) =>
            c.move === "materialize" &&
            c.cardId === target.objectId &&
            c.paymentContributions?.some((payment) =>
              payment.paymentSourceIds?.includes(other.objectId),
            ),
        ),
    ).toBe(true);
    if (use) {
      p.materialize(target, contribution(other));
      passEffectsStack(game);
      expect(object(target).zone).toBe("field");
      expect(object(other).zone).toBe("banishment");
    } else {
      advanceToPhase(game, p.id, "materialize", game.state.turn.number);
      const state = game.state;
      expect(() => p.materialize(target, contribution(other))).toThrow();
      expect(game.state).toEqual(state);
      expect(object(other).zone).toBe("graveyard");
    }
    expect(object(mine).zone).toBe("graveyard");
    expect(object(wrong).zone).toBe("graveyard");
  });

function reachPayment(game: GrandArchiveTestEngine, actor: string, phase: "end" | "materialize") {
  for (let n = 0; n < 65; n++) {
    const wait = game.waitState();
    if (
      phase === "end" &&
      game.state.turn.phase === "end" &&
      wait.kind === "opportunity" &&
      wait.playerId === actor
    )
      return;
    if (
      phase === "materialize" &&
      wait.kind === "materialization-choice" &&
      wait.playerId === actor
    )
      return;
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind} before ${phase}`);
    game.player(wait.playerId).pass();
  }
  throw new Error(`No window in ${phase}`);
}

for (const actor of ["p1", "p2"])
  for (const mode of ["opposing", "mixed", "own", "before", "after"]) {
    it(`${actor}: only the next materialize phase permits opposing Floating Memory (${mode})`, () => {
      const champion = createClassBonusTestChampion(
        orchestratedSeizure,
        false,
        "activation-discount",
      );
      const deck = Array.from({ length: 7 }, () => woodlandSquirrels);
      const grant = requireSingleFace(beseechTheWinds).abilities[0];
      if (grant?.kind !== "card-resolution") throw new Error("Missing materialization");
      const probe = entryConditionResponse("immediate-materialization", grant.effect);
      const ownCount = mode === "own" ? 3 : mode === "mixed" ? 1 : 0;
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: "playerTwo",
        playerOne: {
          id: actor,
          champion,
          zones: {
            hand: [orchestratedSeizure, probe, ...deck],
            graveyard: Array.from({ length: ownCount }, () => favorableWinds),
            "material-deck": [sealedBladeDoa],
            "main-deck": deck,
          },
        },
        playerTwo: {
          id: actor === "p1" ? "p2" : "p1",
          champion,
          zones: {
            graveyard: [favorableWinds, favorableWinds, favorableWinds, woodlandSquirrels],
            hand: [favorableWinds],
            "main-deck": deck,
          },
        },
      });
      let p = game.player(actor);
      reachPayment(game, p.id, "end");
      const source = p.card(orchestratedSeizure),
        weapon = p.card(sealedBladeDoa);
      p.activate(source, { reservePayment: squirrelPayment(game, p.id, 3) });
      passEffectsStack(game);
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      let q = game.player(actor === "p1" ? "p2" : "p1");
      const effect = game.state.ruleModifications.find((r) => r.sourceId === source.objectId);
      if (!effect) throw new Error("Missing Seizure permission");
      if (mode === "before" || mode === "after") {
        if (mode === "after") advanceToMain(game, p.id);
        else reachPayment(game, p.id, "end");
        p.activate(probe);
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
        expect(game.state.stack).toHaveLength(0);
        expect(p.zone("material-deck")).toEqual([weapon]);
        expect(q.zone("banishment")).toHaveLength(0);
        return;
      }
      reachPayment(game, p.id, "materialize");
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      const own = p.cards(favorableWinds, { zone: "graveyard" }).map((c) => c.objectId);
      const opposing = q.cards(favorableWinds, { zone: "graveyard" }).map((c) => c.objectId);
      const use = (ids: readonly (typeof weapon.objectId)[], mine = own) =>
        p.materialize(weapon, {
          floatingMemoryCardIds: mine,
          ...(ids.length
            ? { paymentContributions: [{ ruleId: `instance:${effect.id}`, paymentSourceIds: ids }] }
            : {}),
        });
      const before = game.state;
      const a = opposing[0]!,
        b = opposing[1]!;
      for (const invalid of [
        [a, b],
        [a, b, b],
        [a, b, q.card(woodlandSquirrels, { zone: "graveyard" }).objectId],
        [a, b, q.card(favorableWinds, { zone: "hand" }).objectId],
        ...(own.length ? [[a, b, own[0]!]] : []),
      ]) {
        expect(() => use(invalid, [])).toThrow();
        expect(game.state).toEqual(before);
      }
      const preview = (paymentSourceIds?: typeof opposing) =>
        previewGrandArchiveMaterialization(game.program, game.state, {
          playerId: p.id,
          expectedStateVersion: before.stateVersion,
          command: {
            move: "materialize",
            cardId: weapon.objectId,
            floatingMemoryCardIds: own,
            ...(ownCount < 3
              ? { paymentContributions: [{ ruleId: `instance:${effect.id}`, paymentSourceIds }] }
              : {}),
          },
        });
      if (ownCount < 3) {
        const missing = preview();
        expect(missing.status, JSON.stringify(missing)).toBe("incomplete");
        expect(missing.paymentSteps.at(-1)).toMatchObject({
          kind: "cost-selection",
          candidateIds: opposing,
        });
      }
      const ready = preview(opposing.slice(0, 3 - ownCount));
      expect(ready.status, JSON.stringify(ready)).toBe("ready");
      expect(game.state).toEqual(before);
      if (ready.status !== "ready") throw new Error("Missing materialization");
      p.execute(ready.command);
      expect(p.cards(favorableWinds, { zone: "banishment" })).toHaveLength(ownCount);
      expect(q.cards(favorableWinds, { zone: "banishment" })).toHaveLength(3 - ownCount);
      expect(game.state.random).toEqual(before.random);
      passEffectsStack(game);
      expect(game.state.objects[weapon.objectId]!.zone).toBe("field");
    });
  }

for (const opponentEnd of [false, true]) {
  it(`the phase requirement still applies to a granted activation (opponent end=${opponentEnd})`, () => {
    const champion = createClassBonusTestChampion(
      orchestratedSeizure,
      false,
      "activation-discount",
    );
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: opponentEnd ? "playerTwo" : "playerOne",
      playerOne: {
        champion,
        zones: {
          hand: [activateFromBanishment, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
          banishment: [orchestratedSeizure],
        },
      },
      playerTwo: { champion },
    });
    const p = game.player("player-one"),
      source = p.card(orchestratedSeizure);
    if (opponentEnd) reachPayment(game, p.id, "end");
    p.activate(activateFromBanishment);
    passEffectsStack(game);
    if (opponentEnd) {
      answerDecision(game, "resolve-effect-choice", [source.objectId]);
      answerDecision(game, "announce-effect-activation", {
        reservePayment: squirrelPayment(game, p.id, 3),
      });
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.objects[source.objectId]!.zone).toBe(
      opponentEnd ? "graveyard" : "banishment",
    );
    expect(p.zone("memory")).toHaveLength(opponentEnd ? 3 : 0);
  });
}

it.each([1, 4, 256])(
  "finds a three-card payment among 24 opposing Floating Memory cards with a budget of %i",
  (maximumDecisionCandidates) => {
    const sources = [
      favorableWinds,
      reclaim,
      scatterEssence,
      repellingPalmblast,
      galedErasure,
      welcomeMerriment,
    ];
    const { p, q, game, pay } = cardScenario(orchestratedSeizure, {
      firstPlayer: "playerTwo",
      reserve: 3,
      zones: {
        hand: [orchestratedSeizure],
        "main-deck": copies(4),
        "material-deck": [sealedBladeDoa],
      },
      opponent: {
        graveyard: sources.flatMap((source) => copies(4, source)),
        "main-deck": copies(4),
      },
    });
    reachPayment(game, p.id, "end");
    const source = p.card(orchestratedSeizure);
    p.activate(source, { reservePayment: pay(3) });
    passEffectsStack(game);
    reachPayment(game, p.id, "materialize");
    const blade = p.card(sealedBladeDoa);
    const permission = game.state.ruleModifications.find(
      (rule) => rule.sourceId === source.objectId,
    );
    if (!permission) throw new Error("Missing Seizure permission");
    const before = structuredClone(game.state);
    const manual = previewGrandArchiveMaterialization(game.program, game.state, {
      playerId: p.id,
      expectedStateVersion: before.stateVersion,
      command: {
        move: "materialize",
        cardId: blade.objectId,
        paymentContributions: [
          {
            ruleId: `instance:${permission.id}`,
            paymentSourceIds: q
              .zone("graveyard")
              .slice(-3)
              .map((obj) => obj.objectId),
          },
        ],
      },
    });
    expect(manual.status, JSON.stringify(manual)).toBe("ready");
    const listed = p
      .legalCommands({ maximumDecisionCandidates })
      .find(({ command }) => command.move === "materialize" && command.cardId === blade.objectId);
    expect(game.state).toEqual(before);
    expect(listed).toBeDefined();
    if (listed?.command.move !== "materialize") throw new Error("Missing Sealed Blade");
    p.execute(listed.command);
    expect(q.zone("banishment")).toHaveLength(3);
    expect(q.zone("graveyard")).toHaveLength(21);
    expect(game.state.random).toEqual(before.random);
    passEffectsStack(game);
    expect(game.state.objects[blade.objectId]!.zone).toBe("field");
  },
);
