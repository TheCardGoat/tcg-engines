import { describe, expect, it } from "vitest";

import { proveChampionLineage } from "../../../testing/champion-lineage.ts";
import { danteHematicOverdrive } from "./dante-hematic-overdrive.ts";

import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { elysianOrphan } from "../allies/elysian-orphan.ts";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { divineComedy } from "../masteries/divine-comedy.ts";
import { bloodseekerMagus } from "../../RDO/allies/bloodseeker-magus.ts";

/** @covers MG4zUMPqIC-a1 */
describe("Dante, Hematic Overdrive — Lineage restriction", () => {
  proveChampionLineage({
    card: danteHematicOverdrive,
    lineageName: "Dante",
    level: 4,
    memoryCost: 4,
  });
});

function overdriveFixture(fuel: "field" | "hand" | "memory" | "none" | "both" = "field") {
  const starter = spiritOfFire;
  const game = GrandArchiveTestEngine.startFixture({
    phase: "materialize",
    definitions: [divineComedy],
    playerOne: {
      id: "p1",
      champion: starter,
      lineage: [1, 2, 3].map((level) => lineageTestChampion("Dante", level)),
      zones: {
        "material-deck": [danteHematicOverdrive],
        // A graveyard damage restriction must stop applying when Dante leaves.
        graveyard: fuel === "none" ? [bloodseekerMagus] : [],
        memory: Array.from({ length: 4 }, () => woodlandSquirrels),
        hand: [
          fireball,
          fireball,
          ...(fuel === "hand" || fuel === "memory"
            ? [elysianOrphan, elysianOrphan]
            : fuel === "both"
              ? [elysianOrphan]
              : []),
          ...Array.from({ length: 6 }, () => woodlandSquirrels),
        ],
        field:
          fuel === "field"
            ? [elysianOrphan, elysianOrphan]
            : fuel === "both"
              ? [elysianOrphan]
              : [],
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    },
    playerTwo: {
      id: "p2",
      champion: enableAllTestElements(lineageTestChampion("Opponent", 0)),
      lineage: [enableAllTestElements(lineageTestChampion("Opponent", 1))],
      zones: {
        field: [elysianOrphan],
        hand: [elysianOrphan, fireball, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    },
  });
  const p = game.player("p1");
  const champion = p.card(starter).objectId;
  p.materialize(danteHematicOverdrive);
  expect(game.state.players[p.id]?.mastery).toBeUndefined();
  passEffectsStack(game);
  advanceToMain(game, p.id);
  if (fuel === "memory") {
    p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
      targets: {
        "target-1": [game.player("p2").card(lineageTestChampion("Opponent", 0)).objectId],
      },
      reservePayment: p
        .cards(elysianOrphan, { zone: "hand" })
        .map((c) => ({ kind: "card", cardId: c.objectId })),
    });
    passEffectsStack(game);
  }
  expect(game.state.players[game.player("p1").id]?.mastery?.name).toBe("Divine Comedy");
  expect(game.state.players[game.player("p2").id]?.mastery).toBeUndefined();
  return { game, p, champion };
}
function reachOverdriveEnd(game: GrandArchiveTestEngine, resolve = true) {
  for (let i = 0; i < 64; i++) {
    const decision = game.state.decision;
    if (decision?.kind === "order-triggered-abilities") {
      answerDecision(game, "order-triggered-abilities", decision.pendingTriggerIds);
      continue;
    }
    if (game.state.turn.phase === "end") {
      if (resolve) passEffectsStack(game);
      return;
    }
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    game.player(wait.playerId).pass();
  }
  throw new Error("End phase not reached");
}
/** @covers MG4zUMPqIC-a2 */
describe("Dante, Hematic Overdrive — end-phase upkeep", () => {
  for (const fuel of ["field", "hand", "memory"] as const)
    it(`chooses the ${fuel} payment during resolution and survives, including restoration`, () => {
      const { game, p, champion } = overdriveFixture(fuel);
      const [chosen, other] = p.cards(elysianOrphan, { zone: fuel });
      const source = chosen!.objectId;
      reachOverdriveEnd(game);
      expect(game.state.decision?.kind).toBe("resolve-optional-effect");
      answerDecision(game, "resolve-optional-effect", true);
      expect(game.state.decision?.kind).toBe("resolve-effect-choice");
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        answerDecision(
          current,
          "resolve-effect-choice",
          fuel === "field" ? "sacrifice-elysian" : "banish-elysian",
        );
        answerDecision(current, "resolve-effect-choice", [source]);
        passEffectsStack(current);
        expect(current.state.objects[source]?.zone).toBe(
          fuel === "field" ? "graveyard" : "banishment",
        );
        expect(current.state.objects[other!.objectId]?.zone).toBe(fuel);
        expect(current.state.objects[champion]?.zone).toBe("field");
        expect(current.state.players[p.id]?.lost).toBe(false);
      }
      expect(copy.state).toEqual(game.state);
    });
  it.each(["field", "hand", "memory", "none"] as const)(
    "declining upkeep destroys Dante even with %s fuel, including restoration",
    (fuel) => {
      const { game, champion } = overdriveFixture(fuel);
      reachOverdriveEnd(game);
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        expect(current.state.decision?.kind).toBe("resolve-optional-effect");
        answerDecision(current, "resolve-optional-effect", false);
        passEffectsStack(current);
        expect(current.state.objects[champion]?.zone).toBe("banishment");
        expect(current.state.players[current.player("p1").id]?.lost).toBe(true);
      }
      expect(copy.state).toEqual(game.state);
    },
  );
  it.each(["sacrifice-elysian", "banish-elysian"])(
    "an unavailable %s payment cannot avoid destruction",
    (mode) => {
      const { game, champion } = overdriveFixture("none");
      reachOverdriveEnd(game);
      answerDecision(game, "resolve-optional-effect", true);
      expect(game.legalCommands(game.player("p1").id)).toHaveLength(2);
      answerDecision(game, "resolve-effect-choice", mode);
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(game.state.objects[champion]?.zone).toBe("banishment");
      expect(game.state.players[game.player("p1").id]?.lost).toBe(true);
    },
  );
  it.each(["field", "hand", "memory"] as const)(
    "rejects wrong actor, modes and %s payment identities without mutation",
    (fuel) => {
      const { game, p } = overdriveFixture(fuel);
      reachOverdriveEnd(game);
      answerDecision(game, "resolve-optional-effect", true);
      const before = structuredClone(game.state),
        decision = game.state.decision!;
      for (const answer of [[], ["sacrifice-elysian", "banish-elysian"], "unknown"]) {
        expect(() => answerDecision(game, "resolve-effect-choice", answer)).toThrow();
        expect(game.state).toEqual(before);
      }
      expect(() =>
        game.player("p2").execute({
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer: "sacrifice-elysian",
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      answerDecision(
        game,
        "resolve-effect-choice",
        fuel === "field" ? "sacrifice-elysian" : "banish-elysian",
      );
      const payment = structuredClone(game.state),
        own = p.cards(elysianOrphan, { zone: fuel });
      for (const answer of [
        [],
        [own[0]!.objectId, own[1]!.objectId],
        [own[0]!.objectId, own[0]!.objectId],
        [p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId],
        [game.player("p2").card(elysianOrphan, { zone: "field" }).objectId],
        [game.player("p2").card(elysianOrphan, { zone: "hand" }).objectId],
      ]) {
        expect(() => answerDecision(game, "resolve-effect-choice", answer)).toThrow();
        expect(game.state).toEqual(payment);
      }
      answerDecision(game, "resolve-effect-choice", [own[1]!.objectId]);
      passEffectsStack(game);
      expect(game.state.players[game.player("p1").id]?.lost).toBe(false);
    },
  );
  it("chooses banishment after a response removes the sacrificial object", () => {
    const { game, p, champion } = overdriveFixture("both"),
      q = game.player("p2");
    const ally = p.card(elysianOrphan, { zone: "field" }).objectId,
      hand = p.card(elysianOrphan, { zone: "hand" }).objectId;
    reachOverdriveEnd(game, false);
    expect(game.state.decision).toBeNull();
    const wait = game.waitState();
    if (wait.kind === "opportunity" && wait.playerId !== q.id) game.player(wait.playerId).pass();
    q.activate(fireball, {
      targets: { "target-1": [ally] },
      reservePayment: q
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 4)
        .map((c) => ({ kind: "card", cardId: c.objectId })),
    });
    resolveEntryTop(game);
    expect(game.state.objects[ally]?.zone).toBe("graveyard");
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", true);
    answerDecision(game, "resolve-effect-choice", "banish-elysian");
    passEffectsStack(game);
    expect(game.state.objects[hand]?.zone).toBe("banishment");
    expect(game.state.objects[champion]?.zone).toBe("field");
  });
  it("keeps the granted upkeep on later controller turns, but not opposing turns", () => {
    const { game, p, champion } = overdriveFixture("hand");
    for (let turn = 0; turn < 2; turn++) {
      reachOverdriveEnd(game);
      payHandUpkeep(game);
      expect(p.cards(elysianOrphan, { zone: "hand" })).toHaveLength(1 - turn);
      advanceToMain(game, "p2");
      reachOverdriveEnd(game);
      expect(game.state.decision).toBeNull();
      expect(game.state.objects[champion]?.zone).toBe("field");
      advanceToMain(game, "p1");
    }
    reachOverdriveEnd(game);
    answerDecision(game, "resolve-optional-effect", false);
    passEffectsStack(game);
    expect(game.state.players[game.player("p1").id]?.lost).toBe(true);
  });
  it("the entry-granted mastery can actually activate its first page", () => {
    const { game, p } = overdriveFixture();
    const before = p.zone("hand");
    p.execute({
      move: "activate-ability",
      masteryName: "Divine Comedy",
      abilityId: "ts9VdtFtk1-a1",
    });
    expect(game.state.stack.at(-1)?.selectedModeIds).toEqual(["cascade-1"]);
    expect(p.zone("hand")).toEqual(before);
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
  });
});

function payHandUpkeep(game: GrandArchiveTestEngine) {
  answerDecision(game, "resolve-optional-effect", true);
  answerDecision(game, "resolve-effect-choice", "banish-elysian");
  if (game.state.decision?.kind === "resolve-effect-choice")
    answerDecision(game, "resolve-effect-choice", [
      game.player("p1").cards(elysianOrphan, { zone: "hand" })[0]!.objectId,
    ]);
  passEffectsStack(game);
}
/** @covers MG4zUMPqIC-a3 */
describe("Dante, Hematic Overdrive — damage-dependent end-phase recovery", () => {
  for (const turnPlayer of ["p1", "p2"])
    for (const spells of [0, 1, 2])
      it(`recovers at ${turnPlayer}'s end after ${spells} damaging spells and forgets earlier turns`, () => {
        const { game, p, champion } = overdriveFixture("hand");
        if (turnPlayer === "p2") {
          reachOverdriveEnd(game);
          payHandUpkeep(game);
          advanceToMain(game, "p2");
        }
        for (let i = 0; i < spells; i++) {
          const wait = game.waitState();
          if (wait.kind === "opportunity" && wait.playerId !== p.id)
            game.player(wait.playerId).pass();
          p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
            targets: { "target-1": [champion] },
            reservePayment: p
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 2)
              .map((c) => ({ kind: "card", cardId: c.objectId })),
          });
          passEffectsStack(game);
        }
        expect(game.markedDamage(champion)).toBe(spells * 5);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          reachOverdriveEnd(current);
          if (turnPlayer === "p1") payHandUpkeep(current);
          expect(current.markedDamage(champion)).toBe(Math.max(0, spells * 5 - 7));
          expect(current.state.players[current.player("p1").id]?.lost).toBe(false);
          const next = turnPlayer === "p1" ? "p2" : "p1";
          advanceToMain(current, next);
          reachOverdriveEnd(current);
          if (next === "p1") payHandUpkeep(current);
          expect(current.markedDamage(champion)).toBe(Math.max(0, spells * 5 - 7));
        }
        expect(copy.state).toEqual(game.state);
      });
});
