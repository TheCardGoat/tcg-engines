import { describe, expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { glacialGuidance } from "../../DOA/actions/glacial-guidance.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { dongZhouFalseLiege } from "./dong-zhou-false-liege.ts";

function fixture(matching = true, restInResponse = false) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(dongZhouFalseLiege, matching, "activation-discount"),
  );
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion,
      zones: {
        hand: [
          dongZhouFalseLiege,
          fireball,
          fireball,
          ...Array.from({ length: 12 }, () => woodlandSquirrels),
        ],
        field: [giantTortoise, woodlandSquirrels],
        "main-deck": [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
      },
    },
    playerTwo: {
      id: "p2",
      champion,
      zones: {
        hand: [glacialGuidance, woodlandSquirrels],
        field: [giantTortoise, woodlandSquirrels],
        "main-deck": [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
      },
    },
  });
  const p = game.player("p1"),
    q = game.player("p2");
  p.activate(dongZhouFalseLiege, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 3)
      .map((c) => ({ kind: "card", cardId: c.objectId })),
  });
  if (restInResponse) {
    for (
      let i = 0;
      i < 16 && game.state.objects[p.card(dongZhouFalseLiege).objectId]?.zone !== "field";
      i++
    ) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
      game.player(wait.playerId).pass();
    }
    const wait = game.waitState();
    if (wait.kind === "opportunity" && wait.playerId !== q.id) game.player(wait.playerId).pass();
    q.activate(glacialGuidance, {
      targets: { "target-1": [p.card(dongZhouFalseLiege).objectId] },
      reservePayment: [
        { kind: "card", cardId: q.card(woodlandSquirrels, { zone: "hand" }).objectId },
      ],
    });
  }
  passEffectsStack(game);
  return {
    game,
    p,
    q,
    champion,
    dong: p.card(dongZhouFalseLiege).objectId,
    ownTortoise: p.card(giantTortoise).objectId,
    foeTortoise: q.card(giantTortoise).objectId,
    ownSquirrel: p.card(woodlandSquirrels, { zone: "field" }).objectId,
    foeSquirrel: q.card(woodlandSquirrels, { zone: "field" }).objectId,
  };
}
function reachEnd(game: GrandArchiveTestEngine) {
  for (let i = 0; i < 64; i++) {
    if (game.state.turn.playerId === "p1" && game.state.turn.phase === "end") {
      passEffectsStack(game);
      return;
    }
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    game.player(wait.playerId).pass();
  }
  throw new Error("Did not reach end phase");
}
/** @covers lrbcgpny3d-a2 */
describe("Dong Zhou, False Liege — actual modal outcomes", () => {
  for (const modes of [
    ["mode-1", "mode-2"],
    ["mode-1", "mode-3"],
    ["mode-2", "mode-3"],
  ])
    it(`resolves ${modes.join(" and ")} only after resting, including restoration`, () => {
      const { game, dong, ownTortoise, foeTortoise, ownSquirrel, foeSquirrel, champion } =
        fixture();
      expect(game.state.decision?.kind).toBe("resolve-optional-effect");
      answerDecision(game, "resolve-optional-effect", true);
      expect(game.state.objects[dong]?.states.has("rested")).toBe(true);
      expect(game.state.decision?.kind).toBe("resolve-effect-choice");
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        answerDecision(current, "resolve-effect-choice", [...modes].reverse());
        passEffectsStack(current);
        const damage = modes.includes("mode-1") ? 3 : 0;
        expect(current.markedDamage(dong)).toBe(0);
        for (const id of [ownTortoise, foeTortoise]) expect(current.markedDamage(id)).toBe(damage);
        for (const id of [ownSquirrel, foeSquirrel])
          expect(current.state.objects[id]?.zone).toBe(damage ? "graveyard" : "field");
        expect(
          grandArchiveObjectActiveKeywords(
            current.program,
            current.state,
            current.state.objects[dong]!,
          ).some((k) => k.name === "vigor"),
        ).toBe(modes.includes("mode-3"));
        const p = current.player("p1"),
          target = current.player("p2").card(champion).objectId;
        for (let spell = 0; spell < 2; spell++) {
          p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
            targets: { "target-1": [target] },
            reservePayment: p
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 2)
              .map((c) => ({ kind: "card", cardId: c.objectId })),
          });
          passEffectsStack(current);
          expect(current.state.objects[target]?.damage).toBe(
            (modes.includes("mode-2") ? 4 : 1) + spell,
          );
        }
        reachEnd(current);
        expect(current.state.objects[dong]?.states.has("rested")).toBe(!modes.includes("mode-3"));
        advanceToMain(current, "p2");
        expect(
          grandArchiveObjectActiveKeywords(
            current.program,
            current.state,
            current.state.objects[dong]!,
          ).some((k) => k.name === "vigor"),
        ).toBe(false);
      }
      expect(copy.state).toEqual(game.state);
    });
  it.each([false, true])(
    "declines or lacks the class bonus without resting or any reward: class=%s",
    (matching) => {
      const { game, dong, ownTortoise, foeTortoise } = fixture(matching);
      if (matching) answerDecision(game, "resolve-optional-effect", false);
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.objects[dong]?.states.has("rested")).toBe(false);
      for (const id of [ownTortoise, foeTortoise]) expect(game.markedDamage(id)).toBe(0);
      expect(
        grandArchiveObjectActiveKeywords(game.program, game.state, game.state.objects[dong]!).some(
          (k) => k.name === "vigor",
        ),
      ).toBe(false);
    },
  );
  it("rejects wrong counts, duplicate/unknown modes and the opposing actor atomically", () => {
    const { game } = fixture();
    answerDecision(game, "resolve-optional-effect", true);
    expect(game.state.decision?.kind).toBe("resolve-effect-choice");
    const before = structuredClone(game.state),
      decision = game.state.decision!;
    for (const modes of [
      [],
      ["mode-1"],
      ["mode-1", "mode-1"],
      ["mode-1", "unknown"],
      ["mode-1", "mode-2", "mode-3"],
    ]) {
      expect(() => answerDecision(game, "resolve-effect-choice", modes)).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(() =>
      game.player("p2").execute({
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: ["mode-1", "mode-2"],
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    answerDecision(game, "resolve-effect-choice", ["mode-1", "mode-2"]);
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
  });
  it("does not reward a rest that cannot be performed after a response", () => {
    const { game, dong, ownTortoise, foeTortoise } = fixture(true, true);
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      if (current.state.decision?.kind === "resolve-optional-effect")
        answerDecision(current, "resolve-optional-effect", true);
      passEffectsStack(current);
      expect(current.state.decision).toBeNull();
      expect(current.state.stack).toHaveLength(0);
      expect(current.state.objects[dong]?.states.has("rested")).toBe(true);
      for (const id of [ownTortoise, foeTortoise]) expect(current.markedDamage(id)).toBe(0);
      expect(
        grandArchiveObjectActiveKeywords(
          current.program,
          current.state,
          current.state.objects[dong]!,
        ).some((k) => k.name === "vigor"),
      ).toBe(false);
    }
    expect(copy.state).toEqual(game.state);
  });
  it("unused Empower expires at end of turn", () => {
    const { game, p, q, champion } = fixture();
    answerDecision(game, "resolve-optional-effect", true);
    answerDecision(game, "resolve-effect-choice", ["mode-2", "mode-3"]);
    passEffectsStack(game);
    advanceToMain(game, q.id);
    advanceToMain(game, p.id);
    const target = q.card(champion).objectId;
    p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
      targets: { "target-1": [target] },
      reservePayment: p
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 2)
        .map((c) => ({ kind: "card", cardId: c.objectId })),
    });
    passEffectsStack(game);
    expect(game.state.objects[target]?.damage).toBe(1);
  });
});
