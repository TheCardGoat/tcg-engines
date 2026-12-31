import { describe, expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import { topsyDecree } from "./topsy-decree.ts";
import { grandArchivePlayerId } from "@tcg/grand-archive-engine/runtime";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers Byx6iokcT4-a1 */
describe("Topsy Decree — Imbue", () => {
  proveImbueKeyword({
    card: topsyDecree,
    cost: { kind: "reserve", amount: 3 },
    threshold: 3,
    requirement: "source-elements",
  });
});

describe("Topsy Decree — optional opponent", () => {
  it("can omit its discard target while granting spellshroud", () => {
    const champion = createClassBonusTestChampion(topsyDecree, false, "activation-discount");
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: { champion, zones: { hand: Array.from({ length: 4 }, () => topsyDecree) } },
      playerTwo: { champion, zones: { hand: [topsyDecree] } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const [source, ...payments] = p.cards(topsyDecree, { zone: "hand" });
    p.activate(source!, {
      modeIds: ["spellshroud", "discard"],
      revealForImbue: true,
      reservePayment: payments.map((card) => ({ kind: "card" as const, cardId: card.objectId })),
      targets: { "discarding-opponent": [] },
    });
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    expect(q.cards(topsyDecree, { zone: "hand" })).toHaveLength(1);
    expect(
      grandArchiveObjectActiveKeywords(
        game.program,
        game.state,
        game.state.objects[p.card(champion).objectId]!,
      ),
    ).toContainEqual({ name: "spellshroud" });
  });
});

import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { luxemSight } from "../../DOA/actions/luxem-sight.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";

function modalFixture(count = 2, graves = true) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(topsyDecree, false, "activation-discount"),
  );
  const graveyard = graves ? [giantTortoise, woodlandSquirrels, reclaim] : [];
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion,
      zones: {
        field: [giantTortoise],
        hand: [
          topsyDecree,
          ...Array.from({ length: 4 }, () => fireball),
          ...Array.from({ length: 8 }, () => woodlandSquirrels),
        ],
        graveyard,
        "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
      },
    },
    playerTwo: {
      id: "p2",
      champion,
      zones: {
        field: [giantTortoise],
        hand: Array.from({ length: count }, () => fireball),
        memory: Array.from({ length: count }, () => luxemSight),
        graveyard,
        "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
      },
    },
  });
  return { game, champion };
}
function payment(game: GrandArchiveTestEngine, matching = 3) {
  const p = game.player("p1");
  return [
    ...p.cards(woodlandSquirrels, { zone: "hand" }).slice(0, matching),
    ...p.cards(fireball, { zone: "hand" }).slice(0, 3 - matching),
  ].map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function play(game: GrandArchiveTestEngine, modeIds: string[], target = true) {
  const p = game.player("p1"),
    source = p.card(topsyDecree).objectId;
  p.activate(topsyDecree, {
    modeIds,
    revealForImbue: modeIds.length === 2,
    reservePayment: payment(game),
    ...(modeIds.includes("discard")
      ? { targets: { "discarding-opponent": target ? [game.player("p2").id] : [] } }
      : {}),
  });
  return source;
}
function opportunity(game: GrandArchiveTestEngine, actor: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Expected Opportunity, found ${wait.kind}`);
  if (wait.playerId !== actor) game.player(wait.playerId).pass();
}
function assertBadAnswers(
  game: GrandArchiveTestEngine,
  wrongActor: string,
  validAnswer: unknown,
  answers: unknown[],
) {
  const decision = game.state.decision;
  if (decision?.kind !== "resolve-effect-choice") throw new Error("Expected effect choice");
  const before = structuredClone(game.state);
  expect(() =>
    game.player(wrongActor).execute({
      move: "answer-decision",
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      answer: validAnswer,
    }),
  ).toThrow();
  expect(game.state).toEqual(before);
  for (const answer of answers) {
    expect(() => answerDecision(game, "resolve-effect-choice", answer)).toThrow();
    expect(game.state).toEqual(before);
  }
}

/** @covers Byx6iokcT4-a2 */
describe("Topsy Decree — chooser ownership, mode order and one-graveyard restriction", () => {
  for (const zone of ["hand", "memory"] as const)
    for (const count of [1, 2])
      it(`opponent chooses one of ${count} cards in each zone, discarding from ${zone}`, () => {
        const { game } = modalFixture(count),
          q = game.player("p2"),
          selected = q.zone(zone).at(-1)!.objectId;
        const all = [...q.zone("hand"), ...q.zone("memory")].map((c) => c.objectId),
          source = play(game, ["discard"]);
        passEffectsStack(game);
        expect(game.state.decision).toMatchObject({
          kind: "resolve-effect-choice",
          playerId: "p2",
        });
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          assertBadAnswers(
            current,
            "p1",
            [selected],
            [
              [],
              all.slice(0, 2),
              [selected, selected],
              [source],
              [current.player("p1").cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId],
            ],
          );
          const decision = current.state.decision!;
          const command = {
            move: "answer-decision" as const,
            decisionId: decision.id,
            stateVersion: decision.stateVersion,
            answer: [selected],
          };
          current.player("p2").execute(command);
          passEffectsStack(current);
          expect(current.state.objects[selected]?.zone).toBe("graveyard");
          expect(
            [...current.player("p2").zone("hand"), ...current.player("p2").zone("memory")].map(
              (c) => c.objectId,
            ),
          ).toEqual(all.filter((id) => id !== selected));
          expect(current.state.objects[source]?.zone).toBe("graveyard");
          const after = structuredClone(current.state);
          expect(() => current.player("p2").execute(command)).toThrow();
          expect(current.state).toEqual(after);
          for (const hiddenZone of ["hand", "memory"] as const) {
            const projection = current
              .view(current.player("p1").id)
              .players.find((p) => p.id === "p2")!.zones[hiddenZone];
            expect(projection.visibility).toBe("hidden");
            if (projection.visibility === "hidden") expect(projection.revealedObjects).toEqual([]);
          }
        }
        expect(copy.state).toEqual(game.state);
      });
  it("finishes an empty opponent discard without fabricating a choice", () => {
    const { game } = modalFixture(0),
      source = play(game, ["discard"]);
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.objects[source]?.zone).toBe("graveyard");
  });
  for (const owner of ["p1", "p2"])
    for (const count of [0, 1, 2])
      it(`controller chooses ${count} cards from only ${owner}'s graveyard`, () => {
        const { game } = modalFixture(),
          p = game.player(owner),
          other = game.player(owner === "p1" ? "p2" : "p1"),
          available = p.zone("graveyard").map((c) => c.objectId),
          selected = available.slice(0, count),
          otherGrave = other.zone("graveyard").map((c) => c.objectId);
        const source = play(game, ["banish-graveyard"]);
        passEffectsStack(game);
        expect(game.state.decision).toMatchObject({
          kind: "resolve-effect-choice",
          playerId: "p1",
        });
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          assertBadAnswers(current, "p2", selected, [
            [available[0], otherGrave[0]],
            available,
            [available[0], available[0]],
            [source],
            [current.player("p1").card(giantTortoise, { zone: "field" }).objectId],
          ]);
          answerDecision(current, "resolve-effect-choice", selected);
          passEffectsStack(current);
          for (const id of available) {
            expect(current.state.objects[id]?.zone).toBe(
              selected.includes(id) ? "banishment" : "graveyard",
            );
            expect(current.state.objects[id]?.ownerId).toBe(owner);
          }
          for (const id of otherGrave) expect(current.state.objects[id]?.zone).toBe("graveyard");
          expect(current.state.objects[source]?.zone).toBe("graveyard");
          expect(current.state.decision).toBeNull();
        }
        expect(copy.state).toEqual(game.state);
      });
  it("completes with no cards in either graveyard while its source remains on the stack", () => {
    const { game } = modalFixture(0, false),
      source = play(game, ["banish-graveyard"]);
    passEffectsStack(game);
    if (game.state.decision?.kind === "resolve-effect-choice")
      answerDecision(game, "resolve-effect-choice", []);
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.objects[source]?.zone).toBe("graveyard");
    expect(game.player("p1").zone("banishment")).toHaveLength(0);
  });
  for (const modeIds of [
    ["discard", "banish-graveyard"],
    ["banish-graveyard", "discard"],
  ])
    it(`resolves printed order for ${modeIds.join(" / ")}, including the just-discarded card`, () => {
      const { game } = modalFixture(),
        q = game.player("p2"),
        discarded = q.cards(fireball, { zone: "hand" })[0]!.objectId,
        old = q.card(reclaim, { zone: "graveyard" }).objectId,
        source = play(game, modeIds);
      passEffectsStack(game);
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: "p2" });
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        answerDecision(current, "resolve-effect-choice", [discarded]);
        passEffectsStack(current);
        expect(current.state.objects[discarded]?.zone).toBe("graveyard");
        expect(current.state.objects[source]?.zone).toBe("effects-stack");
        expect(current.state.decision).toMatchObject({
          kind: "resolve-effect-choice",
          playerId: "p1",
        });
        answerDecision(current, "resolve-effect-choice", [discarded, old]);
        passEffectsStack(current);
        expect(current.state.objects[discarded]?.zone).toBe("banishment");
        expect(current.state.objects[old]?.zone).toBe("banishment");
        expect(current.state.objects[source]?.zone).toBe("graveyard");
      }
      expect(copy.state).toEqual(game.state);
    });
  for (const extra of [undefined, "discard", "banish-graveyard"])
    it(`Spellshroud works during remaining choices and expires, additional mode=${extra ?? "none"}`, () => {
      const { game, champion } = modalFixture(5),
        source = play(game, extra ? [extra, "spellshroud"] : ["spellshroud"]),
        hero = game.player("p1").card(champion).objectId;
      passEffectsStack(game);
      expect(
        grandArchiveObjectActiveKeywords(game.program, game.state, game.state.objects[hero]!),
      ).toContainEqual({ name: "spellshroud" });
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        if (extra) {
          expect(current.state.decision).toMatchObject({
            kind: "resolve-effect-choice",
            playerId: extra === "discard" ? "p2" : "p1",
          });
          answerDecision(
            current,
            "resolve-effect-choice",
            extra === "discard"
              ? [current.player("p2").cards(luxemSight, { zone: "memory" })[0]!.objectId]
              : [],
          );
          passEffectsStack(current);
        }
        expect(current.state.objects[source]?.zone).toBe("graveyard");
        for (const actor of ["p1", "p2"]) {
          opportunity(current, actor);
          const p = current.player(actor),
            cards = p.cards(fireball, { zone: "hand" }),
            pay =
              actor === "p1"
                ? p.cards(woodlandSquirrels, { zone: "hand" }).slice(0, 4)
                : cards.slice(1, 5);
          const before = structuredClone(current.state);
          expect(() =>
            p.activate(cards[0]!, {
              reservePayment: pay.map((c) => ({ kind: "card", cardId: c.objectId })),
              targets: { "target-1": [hero] },
            }),
          ).toThrow();
          expect(current.state).toEqual(before);
        }
        advanceToMain(current, "p2");
        const q = current.player("p2"),
          cards = q.cards(fireball, { zone: "hand" });
        q.activate(cards[0]!, {
          reservePayment: cards.slice(1, 5).map((c) => ({ kind: "card", cardId: c.objectId })),
          targets: { "target-1": [hero] },
        });
        passEffectsStack(current);
        expect(current.markedDamage(hero)).toBe(1);
      }
      expect(copy.state).toEqual(game.state);
    });
  for (const matching of [0, 2, 3])
    for (const reveal of [false, true])
      it(`mode count follows paid Imbue: matching=${matching}, reveal=${reveal}`, () => {
        const { game } = modalFixture(),
          p = game.player("p1"),
          imbued = matching === 3 && reveal,
          before = structuredClone(game.state),
          base = { reservePayment: payment(game, matching), revealForImbue: reveal };
        for (const modeIds of [
          [],
          ["unknown"],
          ["spellshroud", "spellshroud"],
          ["spellshroud", "discard", "banish-graveyard"],
          imbued ? ["spellshroud"] : ["spellshroud", "discard"],
        ]) {
          expect(() => p.activate(topsyDecree, { ...base, modeIds })).toThrow();
          expect(game.state).toEqual(before);
        }
        p.activate(topsyDecree, {
          ...base,
          modeIds: imbued ? ["spellshroud", "discard"] : ["spellshroud"],
          ...(imbued ? { targets: { "discarding-opponent": [] } } : {}),
        });
        expect(game.state.stack.at(-1)?.activationStates.includes("imbued")).toBe(imbued);
        passEffectsStack(game);
        expect(game.state.decision).toBeNull();
      });
  it("rejects a self-target, unknown player, repeated opponent or extra player", () => {
    const { game } = modalFixture(),
      p = game.player("p1"),
      before = structuredClone(game.state);
    for (const targets of [["p1"], ["unknown"], ["p2", "p2"], ["p1", "p2"]]) {
      expect(() =>
        p.activate(topsyDecree, {
          modeIds: ["discard"],
          reservePayment: payment(game),
          targets: { "discarding-opponent": targets.map(grandArchivePlayerId) },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
  });
  it("rechecks the opponent's hand and memory after a response moves cards between those zones", () => {
    const { game, champion } = modalFixture(5),
      q = game.player("p2"),
      cards = q.cards(fireball, { zone: "hand" }),
      source = play(game, ["discard"]);
    opportunity(game, "p2");
    q.activate(cards[0]!, {
      reservePayment: cards.slice(1).map((c) => ({ kind: "card", cardId: c.objectId })),
      targets: { "target-1": [game.player("p1").card(champion).objectId] },
    });
    resolveEntryTop(game);
    expect(q.zone("hand")).toHaveLength(0);
    expect(q.cards(fireball, { zone: "memory" })).toHaveLength(4);
    passEffectsStack(game);
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      expect(current.state.decision).toMatchObject({
        kind: "resolve-effect-choice",
        playerId: "p2",
      });
      answerDecision(current, "resolve-effect-choice", [cards[1]!.objectId]);
      passEffectsStack(current);
      expect(current.state.objects[cards[1]!.objectId]?.zone).toBe("graveyard");
      expect(current.state.objects[source]?.zone).toBe("graveyard");
    }
    expect(copy.state).toEqual(game.state);
  });
});
