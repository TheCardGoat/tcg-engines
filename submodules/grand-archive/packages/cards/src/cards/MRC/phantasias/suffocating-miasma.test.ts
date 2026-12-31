import { playImbueEntry } from "../../../testing/imbued-entry.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { gloamspireHeadhunter } from "../../P24/allies/gloamspire-headhunter.ts";
import {
  answerDecision,
  currentDecision,
  advanceToMain,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { suffocatingMiasma } from "./suffocating-miasma.ts";

/** @covers coxpnjvt9y-a1 */
describe("Suffocating Miasma — Imbue keyword", () => {
  proveImbueKeyword({
    card: suffocatingMiasma,
    cost: { kind: "reserve", amount: 2 },
    threshold: 2,
    requirement: "source-elements",
  });
});

/** @covers coxpnjvt9y-a3 */
for (const allies of [0, 1, 2])
  it(`requires an opposing ally debuff at recollection or deals two damage, allies=${allies}`, () => {
    const { p, q, game, object } = cardScenario(suffocatingMiasma, {
      zones: { field: [suffocatingMiasma, giantTortoise], "main-deck": copies(3) },
      opponent: { field: copies(allies, giantTortoise), "main-deck": copies(3) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    advanceToPhase(game, q.id, "recollection");
    passEffectsStack(game);
    const candidates = q.cards(giantTortoise);
    if (allies) {
      expect(currentDecision(game)?.playerId).toBe(q.id);
      expect(() => answerDecision(game, "resolve-effect-choice", [])).toThrow();
      expect(() =>
        answerDecision(game, "resolve-effect-choice", [p.card(giantTortoise).objectId]),
      ).toThrow();
      answerDecision(game, "resolve-effect-choice", [candidates[0]!.objectId]);
      passEffectsStack(game);
    }
    expect(object(foe).damage).toBe(allies ? 0 : 2);
    for (const [index, card] of candidates.entries())
      expect(object(card).counters.debuff ?? 0).toBe(Number(index === 0));
    advanceToMain(game, p.id, game.state.turn.number);
    expect(object(hero).damage).toBe(0);
    expect(object(p.card(giantTortoise)).counters.debuff ?? 0).toBe(0);
  });

/** @covers coxpnjvt9y-a2 */
for (const reveal of [true, false])
  for (const accept of [true, false])
    for (const opposing of [true, false])
      it(`puts three debuffs on a chosen ally only after accepting the imbued effect, ${reveal}, ${accept}, opponent=${opposing}`, () => {
        const { game, p, q, stat, object, imbued } = playImbueEntry(
          suffocatingMiasma,
          gloamspireHeadhunter,
          2,
          2,
          reveal,
          { zones: { field: [giantTortoise] }, opponent: { field: [giantTortoise] } },
        );
        const own = p.card(giantTortoise),
          theirs = q.card(giantTortoise);
        expect(imbued).toBe(reveal);
        announceTrigger(game, [opposing ? theirs : own], [[p.zone("field")[0]!], [own, theirs]]);
        passEffectsStack(game);
        if (reveal) {
          answerDecision(game, "resolve-optional-effect", accept);
          passEffectsStack(game);
        }
        for (const ally of [own, theirs]) {
          const n = reveal && accept && (ally === theirs) === opposing ? 3 : 0;
          expect(object(ally).counters.debuff ?? 0).toBe(n);
          expect(stat(ally, "life")).toBe(6 - n);
        }
      });
