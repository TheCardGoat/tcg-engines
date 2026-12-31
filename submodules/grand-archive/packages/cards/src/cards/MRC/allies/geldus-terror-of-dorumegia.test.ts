import { describe } from "vitest";
import { geldusTerrorOfDorumegia } from "./geldus-terror-of-dorumegia.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";

/** @covers n9yvn1uoy5-a1 */
describe("Geldus, Terror of Dorumegia Pride", () => {
  provePrideAlly({ card: geldusTerrorOfDorumegia, power: 5, pride: 4 });
});

import { proveLevelActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
/** @covers n9yvn1uoy5-a2 */
describe("geldusTerrorOfDorumegia — level discount", () => {
  proveLevelActivationDiscount({
    card: geldusTerrorOfDorumegia,
    discount: 2,
    threshold: 3,
    classBonus: false,
    preparation: "ordinary",
  });
});

import { expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { glacialGuidance } from "../../DOA/actions/glacial-guidance.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";

function entryFixture(owner = "p1", matching = true) {
  const champion = enableAllTestElements(
    grantTestChampionLevel(
      createClassBonusTestChampion(geldusTerrorOfDorumegia, matching, "activation-discount"),
      4,
    ),
  );
  const zones = () => ({
    field: [giantTortoise],
    hand: [
      geldusTerrorOfDorumegia,
      fireball,
      glacialGuidance,
      reclaim,
      ...Array.from({ length: 12 }, () => woodlandSquirrels),
    ],
    "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
  });
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: owner === "p1" ? "playerOne" : "playerTwo",
    playerOne: { id: "p1", champion, zones: zones() },
    playerTwo: { id: "p2", champion, zones: zones() },
  });
  const source = game.player(owner).card(geldusTerrorOfDorumegia).objectId;
  game
    .player(owner)
    .activate(geldusTerrorOfDorumegia, { reservePayment: entryPayment(game, owner, 4) });
  passEffectsStack(game);
  expect(game.state.objects[source]?.zone).toBe("field");
  return { game, champion, source };
}
function entryPayment(game: GrandArchiveTestEngine, actor: string, count: number) {
  return game
    .player(actor)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, count)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function entryOpportunity(game: GrandArchiveTestEngine, actor: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Expected Opportunity, found ${wait.kind}`);
  if (wait.playerId !== actor) game.player(wait.playerId).pass();
}
function hasEntryKeyword(
  game: GrandArchiveTestEngine,
  id: ReturnType<typeof entryFixture>["source"],
  name: string,
) {
  return grandArchiveObjectActiveKeywords(game.program, game.state, game.state.objects[id]!).some(
    (k) => k.name === name,
  );
}

/** @covers n9yvn1uoy5-a3 */
describe("Geldus — class entry choice and next-controller-turn expiry", () => {
  for (const owner of ["p1", "p2"]) {
    const other = owner === "p1" ? "p2" : "p1";
    it(`does not offer an entry mode without ${owner}'s matching class`, () => {
      const { game, source } = entryFixture(owner, false);
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
      expect(hasEntryKeyword(game, source, "spellshroud")).toBe(false);
      expect(hasEntryKeyword(game, source, "taunt")).toBe(false);
      advanceToMain(game, other);
      game.player(other).declareAttack(giantTortoise, game.player(owner).card(giantTortoise));
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(game.player(owner).card(giantTortoise).objectId)).toBe(1);
    });
    for (const [modeId, keyword] of [
      ["choice-1", "spellshroud"],
      ["choice-2", "taunt"],
    ] as const) {
      it(`${owner} announces only ${keyword}; it lasts through the opponent turn and expires at the next turn's beginning`, () => {
        const { game, source } = entryFixture(owner);
        expect(game.state.decision).toMatchObject({
          kind: "announce-triggered-ability",
          playerId: owner,
        });
        expect(hasEntryKeyword(game, source, keyword)).toBe(false);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          const decision = current.state.decision!;
          const before = structuredClone(current.state);
          const answer = {
            move: "answer-decision" as const,
            decisionId: decision.id,
            stateVersion: decision.stateVersion,
            answer: { modeIds: [modeId] },
          };
          expect(() => current.player(other).execute(answer)).toThrow();
          expect(current.state).toEqual(before);
          for (const modeIds of [[], ["unknown"], ["choice-1", "choice-2"], [modeId, modeId]]) {
            expect(() =>
              answerDecision(current, "announce-triggered-ability", { modeIds }),
            ).toThrow();
            expect(current.state).toEqual(before);
          }
          current.player(owner).execute(answer);
          expect(hasEntryKeyword(current, source, keyword)).toBe(false);
          const pending = structuredClone(current.state);
          expect(() => current.player(owner).execute(answer)).toThrow();
          expect(current.state).toEqual(pending);
          passEffectsStack(current);
          expect(hasEntryKeyword(current, source, keyword)).toBe(true);
          expect(
            hasEntryKeyword(current, source, keyword === "taunt" ? "spellshroud" : "taunt"),
          ).toBe(false);
          expect(
            hasEntryKeyword(current, current.player(owner).card(giantTortoise).objectId, keyword),
          ).toBe(false);
          advanceToMain(current, other);
          expect(hasEntryKeyword(current, source, keyword)).toBe(true);
          for (let steps = 0; current.state.turn.playerId !== owner && steps < 64; steps++) {
            const wait = current.waitState();
            if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
            current.player(wait.playerId).pass();
          }
          expect(current.state.turn.playerId).toBe(owner);
          expect(current.state.turn.phase).not.toBe("main");
          expect(hasEntryKeyword(current, source, keyword)).toBe(false);
        }
        expect(copy.state).toEqual(game.state);
      });
    }
    for (const caster of [owner, other]) {
      it(`${owner}'s resolved Spellshroud rejects ${caster}'s Spell but permits targeting a different ally`, () => {
        const { game, source } = entryFixture(owner);
        answerDecision(game, "announce-triggered-ability", { modeIds: ["choice-1"] });
        passEffectsStack(game);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          if (caster !== owner) advanceToMain(current, other);
          entryOpportunity(current, caster);
          const p = current.player(caster),
            before = structuredClone(current.state);
          expect(() =>
            p.activate(fireball, {
              reservePayment: entryPayment(current, caster, 4),
              targets: { "target-1": [source] },
            }),
          ).toThrow();
          expect(current.state).toEqual(before);
          const target = current.player(owner).card(giantTortoise).objectId;
          p.activate(fireball, {
            reservePayment: entryPayment(current, caster, 4),
            targets: { "target-1": [target] },
          });
          passEffectsStack(current);
          expect(current.markedDamage(target)).toBe(5);
          expect(current.markedDamage(source)).toBe(0);
        }
        expect(copy.state).toEqual(game.state);
      });
    }
    for (const rested of [false, true]) {
      it(`${owner}'s Taunt constrains actual attack declarations only while awake (rested=${rested})`, () => {
        const { game, champion, source } = entryFixture(owner);
        answerDecision(game, "announce-triggered-ability", { modeIds: ["choice-2"] });
        passEffectsStack(game);
        advanceToMain(game, other);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          const q = current.player(other),
            p = current.player(owner);
          if (rested) {
            q.activate(glacialGuidance, {
              reservePayment: entryPayment(current, other, 1),
              targets: { "target-1": [source] },
            });
            passEffectsStack(current);
          }
          expect(current.state.objects[source]?.states.has("rested")).toBe(rested);
          if (!rested) {
            const before = structuredClone(current.state);
            for (const target of [p.card(champion), p.card(giantTortoise)]) {
              expect(() => q.declareAttack(giantTortoise, target)).toThrow();
              expect(current.state).toEqual(before);
            }
          }
          const target = rested ? p.card(champion).objectId : source;
          q.declareAttack(
            giantTortoise,
            rested ? p.card(champion) : p.card(geldusTerrorOfDorumegia),
          );
          current.resolveCombatWithoutRetaliation();
          expect(current.markedDamage(target)).toBe(1);
        }
        expect(copy.state).toEqual(game.state);
      });
    }
  }
  it("Spellshroud does not apply before the announced trigger resolves", () => {
    const { game, source } = entryFixture();
    answerDecision(game, "announce-triggered-ability", { modeIds: ["choice-1"] });
    entryOpportunity(game, "p2");
    game.player("p2").activate(fireball, {
      reservePayment: entryPayment(game, "p2", 4),
      targets: { "target-1": [source] },
    });
    resolveEntryTop(game);
    expect(game.markedDamage(source)).toBe(5);
    expect(hasEntryKeyword(game, source, "spellshroud")).toBe(false);
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(hasEntryKeyword(current, source, "spellshroud")).toBe(true);
      expect(current.markedDamage(source)).toBe(5);
    }
    expect(copy.state).toEqual(game.state);
  });
  it("leaving and re-entering clears the old Taunt grant and allows a fresh Spellshroud choice", () => {
    const { game, source } = entryFixture();
    answerDecision(game, "announce-triggered-ability", { modeIds: ["choice-2"] });
    passEffectsStack(game);
    entryOpportunity(game, "p1");
    game.player("p1").activate(reclaim, {
      reservePayment: entryPayment(game, "p1", 2),
      targets: { "target-1": [source] },
    });
    passEffectsStack(game);
    expect(game.state.objects[source]?.zone).toBe("hand");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      entryOpportunity(current, "p1");
      current
        .player("p1")
        .activate(geldusTerrorOfDorumegia, { reservePayment: entryPayment(current, "p1", 4) });
      passEffectsStack(current);
      expect(hasEntryKeyword(current, source, "taunt")).toBe(false);
      answerDecision(current, "announce-triggered-ability", { modeIds: ["choice-1"] });
      passEffectsStack(current);
      expect(hasEntryKeyword(current, source, "spellshroud")).toBe(true);
      expect(hasEntryKeyword(current, source, "taunt")).toBe(false);
    }
    expect(copy.state).toEqual(game.state);
  });
});
