import { fireball } from "../../DOA/actions/fireball.ts";
import { auspiciousManifestation } from "../../RDO/actions/auspicious-manifestation.ts";
import { whirlwindThreads } from "../actions/whirlwind-threads.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { fabledRubyFatestone } from "./fabled-ruby-fatestone.ts";
import {
  proveFatestoneTransformPayment,
  transformFabled,
} from "../../../testing/fatestone-transform.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { resolveEntryTop, restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import {
  passEffectsStack,
  advanceToPhase,
  answerDecision,
  currentDecision,
} from "../../../testing/decisions.ts";
import { fireworksDisplay } from "../../P24/actions/fireworks-display.ts";
import { frozenNova } from "../../DOA/actions/frozen-nova.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers mzf5dmpqbc-a1 */
describe("Fabled Ruby Fatestone — printed keywords", () => {
  proveKeywordGroup({
    card: fabledRubyFatestone,
    keywords: [
      {
        name: "immortality",
      },
      {
        name: "spellshroud",
      },
    ],
  });
});

/** @covers mzf5dmpqbc-a4 */
describe("fabledRubyFatestone transform payment", () =>
  proveFatestoneTransformPayment(fabledRubyFatestone, 7));

/** @covers mzf5dmpqbc-a3 */
describe("Fabled Ruby Fatestone — one quest for each own fire damage event", () => {
  for (const owner of ["p1", "p2"])
    for (const matching of [false, true])
      for (const ownCaster of [false, true])
        for (const allies of [0, 3])
          for (const fire of [false, true])
            it(`${owner}, Guo Jia=${matching}, own caster=${ownCaster}, allies=${allies}, fire=${fire}`, () => {
              const caster = ownCaster ? owner : owner === "p1" ? "p2" : "p1",
                card = fire ? fireworksDisplay : frozenNova;
              const champion = enableAllTestElements(
                lineageTestChampion(matching ? "Guo Jia" : "Other", 0),
              );
              const player = (id: string) => ({
                id,
                champion:
                  id === owner
                    ? champion
                    : enableAllTestElements(lineageTestChampion(matching ? "Other" : "Guo Jia", 0)),
                zones: {
                  field: [
                    ...(id === owner ? [fabledRubyFatestone] : []),
                    ...Array.from({ length: allies }, () => giantTortoise),
                  ],
                  hand: [card, card, ...Array.from({ length: 16 }, () => woodlandSquirrels)],
                },
              });
              const game = GrandArchiveTestEngine.startFixture({
                firstPlayer: caster === "p1" ? "playerOne" : "playerTwo",
                playerOne: player("p1"),
                playerTwo: player("p2"),
              });
              const p = game.player(owner),
                actor = game.player(caster),
                hero = p.card(champion);
              for (let n = 1; n <= 2; n++) {
                actor.activate(actor.cards(card, { zone: "hand" })[0]!, {
                  reservePayment: actor
                    .cards(woodlandSquirrels, { zone: "hand" })
                    .slice(0, fire ? 3 : 8)
                    .map((ref) => ({ kind: "card", cardId: ref.objectId })),
                  ...(fire ? { targets: { "target-player": [p.id] } } : {}),
                });
                resolveEntryTop(game);
                const enabled = matching && ownCaster && fire;
                expect(game.state.decision).toBeNull();
                expect(game.state.stack).toHaveLength(enabled ? 1 : 0);
                const copy = restoreImbuedEntry(game);
                for (const current of [game, copy]) {
                  passEffectsStack(current);
                  expect(current.state.objects[hero.objectId]?.counters["named:quest"] ?? 0).toBe(
                    enabled ? n : 0,
                  );
                  expect(current.state.objects[hero.objectId]?.damage).toBe(fire ? n : 0);
                  expect(current.state.stack).toHaveLength(0);
                }
                expect(copy.state).toEqual(game.state);
              }
            });
});

/** @covers mzf5dmpqbc-a2 */
for (const name of ["Guo Jia", "Other"])
  it(`damages each champion once at the controller's recollection, ${name}`, () => {
    const { game, p, q, object } = cardScenario(fabledRubyFatestone, {
      name,
      zones: { field: [fabledRubyFatestone], "main-deck": copies(6) },
      opponent: { "main-deck": copies(6) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    advanceToPhase(game, q.id, "recollection");
    passEffectsStack(game);
    for (const ref of [hero, foe]) expect(object(ref).damage).toBe(0);
    advanceToPhase(game, p.id, "recollection");
    passEffectsStack(game);
    for (const ref of [hero, foe]) expect(object(ref).damage).toBe(Number(name === "Guo Jia"));
    expect(object(hero).counters["named:quest"] ?? 0).toBe(Number(name === "Guo Jia"));
  });

/** @covers zth3uamdjb-a2 */
for (const amount of [2, 3, 4])
  for (const accept of [false, true])
    it(`returns Suzaku immediately for three Fire cards on banishment, available=${amount}, accept=${accept}`, () => {
      const fixture = cardScenario(fabledRubyFatestone, {
        name: "Guo Jia",
        reserve: 9,
        zones: {
          hand: [...copies(7, whirlwindThreads), auspiciousManifestation],
          field: [fabledRubyFatestone],
          graveyard: [...copies(amount, fireball), giantTortoise],
        },
      });
      const { game, p, pay, object, stat } = fixture;
      const source = transformFabled(fixture, fabledRubyFatestone, 7),
        fire = p.cards(fireball);
      p.activate(auspiciousManifestation, { reservePayment: pay(2) });
      passEffectsStack(game);
      if (currentDecision(game)?.kind === "resolve-effect-choice")
        answerDecision(game, "resolve-effect-choice", [source.objectId]);
      passEffectsStack(game);
      expect(object(source).zone).toBe("banishment");
      if (amount >= 3) {
        answerDecision(game, "resolve-optional-effect", accept);
        if (accept && amount > 3) {
          const ids = fire.map((c) => c.objectId);
          expect(() => answerDecision(game, "resolve-effect-choice", ids.slice(0, 2))).toThrow();
          expect(() =>
            answerDecision(game, "resolve-effect-choice", [
              ...ids.slice(0, 2),
              p.card(giantTortoise).objectId,
            ]),
          ).toThrow();
          answerDecision(game, "resolve-effect-choice", ids.slice(0, 3));
        }
      } else if (currentDecision(game)?.kind === "resolve-optional-effect") {
        expect(() => answerDecision(game, "resolve-optional-effect", true)).toThrow();
        answerDecision(game, "resolve-optional-effect", false);
      }
      passEffectsStack(game);
      const returned = accept && amount >= 3;
      expect(game.state.decision).toBeNull();
      expect(object(source).zone).toBe(returned ? "field" : "banishment");
      expect(p.cards(fireball, { zone: "banishment" })).toHaveLength(returned ? 3 : 0);
      if (returned) {
        expect(object(source).face).toBe("transformed");
        expect(stat(source, "power")).toBe(4);
      }
    });
