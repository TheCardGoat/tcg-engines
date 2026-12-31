import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { nippingKicker } from "../../RDO/actions/nipping-kicker.ts";
import { lostInThought } from "./lost-in-thought.ts";

/** @covers egbscxwjbq-a1 */
for (const x of [0, 1, 3, 5])
  for (const amount of [-1, 0, Math.min(x, 3)].filter((n, i, a) => a.indexOf(n) === i))
    it(`declares X independently of the number of Floating Memory cards selected, X=${x}, choose=${amount}`, () => {
      const { game, p, q, object, activateFor } = cardScenario(lostInThought, {
        reserve: 6,
        zones: {
          hand: [lostInThought],
          graveyard: [giantTortoise, ...copies(3, reclaim)],
          "main-deck": copies(6),
        },
        opponent: { graveyard: [reclaim] },
      });
      const eligible = p.cards(reclaim),
        top = p.zone("main-deck");
      activateFor(lostInThought, x, { variables: { X: x } });
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", amount >= 0);
      if (x > 0 && amount >= 0) {
        const before = game.state;
        for (const invalid of [
          [q.card(reclaim)],
          [p.card(giantTortoise)],
          ...(x < 3 ? [eligible.slice(0, x + 1)] : []),
        ])
          expect(() =>
            answerDecision(
              game,
              "resolve-effect-choice",
              invalid.map((r) => r.objectId),
            ),
          ).toThrow();
        expect(game.state).toEqual(before);
        answerDecision(
          game,
          "resolve-effect-choice",
          eligible.slice(0, amount).map((r) => r.objectId),
        );
      }
      passEffectsStack(game);
      const n = Math.max(0, amount);
      expect(currentDecision(game)).toBeFalsy();
      expect(p.zone("main-deck")).toEqual(top.slice(n));
      for (const [i, card] of eligible.entries())
        expect(object(card).zone).toBe(i < n ? "banishment" : "graveyard");
      for (const card of top.slice(0, n)) expect(object(card).zone).toBe("hand");
    });

for (const actor of ["p1", "p2"])
  for (const [x, count] of [
    [0, 0],
    [1, 1],
    [2, 2],
    [4, 2],
    [4, 0],
    [4, -1],
  ] as const) {
    it(`${actor}: X=${x} pays the printed cost and draws only for the ${count < 0 ? "declined" : count} banishments`, () => {
      const champion = createClassBonusTestChampion(lostInThought, false, "activation-discount");
      const cards = Array.from({ length: 5 }, () => woodlandSquirrels);
      const other = actor === "p1" ? "p2" : "p1";
      let game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          id: actor,
          champion,
          zones: {
            hand: [lostInThought, ...cards],
            graveyard: [nippingKicker, nippingKicker, nippingKicker, woodlandSquirrels],
            "main-deck": cards,
          },
        },
        playerTwo: { id: other, champion, zones: { graveyard: [nippingKicker] } },
      });
      let p = game.player(actor);
      const source = p.card(lostInThought),
        deck = p.zone("main-deck"),
        floating = p.cards(nippingKicker, { zone: "graveyard" }),
        pay = p.cards(woodlandSquirrels, { zone: "hand" });
      const activate = (amount: number) =>
        p.activate(source, {
          variables: { X: x },
          reservePayment: pay.slice(0, amount).map((c) => ({ kind: "card", cardId: c.objectId })),
        });
      const before = game.state;
      expect(() => activate(x + 1)).toThrow();
      if (x > 0) expect(() => activate(x - 1)).toThrow();
      expect(game.state).toEqual(before);
      activate(x);
      expect(p.zone("memory")).toEqual(pay.slice(0, x));
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", count >= 0);
      passEffectsStack(game);
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      const selected = floating.slice(1, 1 + Math.max(count, 0));
      if (x > 0 && count >= 0) {
        const invalid = [
          [p.card(woodlandSquirrels, { zone: "graveyard" }).objectId],
          [game.player(other).card(nippingKicker).objectId],
          [floating[0]!.objectId, floating[0]!.objectId],
        ];
        if (x < floating.length) invalid.push(floating.slice(0, x + 1).map((c) => c.objectId));
        for (const ids of invalid) {
          const pending = game.state;
          expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
          expect(game.state).toEqual(pending);
        }
        answerDecision(
          game,
          "resolve-effect-choice",
          selected.map((c) => c.objectId),
        );
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      expect(p.zone("banishment")).toEqual(selected);
      expect(p.zone("hand")).toEqual([...pay.slice(x), ...deck.slice(0, selected.length)]);
      expect(p.zone("main-deck")).toEqual(deck.slice(selected.length));
      expect(p.zone("graveyard")).toContainEqual(source);
      expect(game.player(other).zone("graveyard")).toHaveLength(1);
    });
  }
