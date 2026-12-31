import { lumberingSteed } from "../../AMB/allies/lumbering-steed.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { ordinaryHorse } from "../../AMB/allies/ordinary-horse.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { ritaiStablemaster } from "./ritai-stablemaster.ts";
import { it, expect } from "vitest";

/** @covers ba0tqvwlp1-a1 */
for (const horse of [true, false])
  for (const count of [-1, 0, 1, 2])
    it(`may discard up to two Fire cards and draw that many into memory, Horse=${horse}, choice=${count}`, () => {
      const { game, p, object, pay } = cardScenario(ritaiStablemaster, {
        reserve: 2,
        zones: {
          field: [horse ? ordinaryHorse : giantTortoise],
          hand: [ritaiStablemaster, giantTortoise, ...copies(3, blitzMage)],
          "main-deck": copies(5),
        },
        opponent: { field: [ordinaryHorse] },
      });
      const fire = p.cards(blitzMage),
        ids = fire.map((c) => c.objectId),
        deck = p.zone("main-deck");
      p.activate(ritaiStablemaster, { reservePayment: pay(2) });
      passEffectsStack(game);
      if (horse) {
        answerDecision(game, "resolve-optional-effect", count >= 0);
        if (count >= 0) {
          expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
          expect(() =>
            answerDecision(game, "resolve-effect-choice", [
              p.card(giantTortoise, { zone: "hand" }).objectId,
            ]),
          ).toThrow();
          answerDecision(game, "resolve-effect-choice", ids.slice(0, count));
        }
        passEffectsStack(game);
      }
      const n = horse ? Math.max(0, count) : 0;
      expect(game.state.decision).toBeNull();
      expect(p.zone("memory")).toHaveLength(n + 2);
      for (const [index, entry] of fire.entries()) {
        expect(object(entry).zone).toBe(index < n ? "graveyard" : "hand");
        expect(object(deck[index]!).zone).toBe(index < n ? "memory" : "main-deck");
      }
    });

/** @covers ba0tqvwlp1-a2 */
for (const n of [0, 1, 2, 3])
  it(`grants Kindle 3 only to Horse cards you activate and requires the balance in reserve, contribution=${n}`, () => {
    const { game, p, q, object, pay } = cardScenario(ritaiStablemaster, {
      reserve: 5,
      zones: {
        field: [ritaiStablemaster],
        hand: [lumberingSteed, giantTortoise],
        graveyard: [...copies(4, blitzMage), ordinaryHorse],
      },
      opponent: { graveyard: [blitzMage] },
    });
    const fire = p.cards(blitzMage).map((c) => c.objectId);
    const use = (fuel: typeof fire, amount: number, horse = true) =>
      p.activate(horse ? lumberingSteed : giantTortoise, {
        kindleCardIds: fuel,
        reservePayment: pay(amount),
      });
    const before = game.state;
    expect(() => use(fire, 0)).toThrow();
    expect(() => use(fire.slice(0, 1), 3, false)).toThrow();
    for (const wrong of [
      [q.card(blitzMage).objectId],
      [p.card(ordinaryHorse).objectId],
      [fire[0]!, fire[0]!],
    ]) {
      expect(() => use(wrong, 4 - wrong.length)).toThrow();
    }
    expect(() => use(fire.slice(0, n), 3 - n)).toThrow();
    expect(game.state).toEqual(before);
    use(fire.slice(0, n), 4 - n);
    expect(
      p
        .zone("banishment")
        .map((c) => c.objectId)
        .sort(),
    ).toEqual(fire.slice(0, n).sort());
    expect(p.zone("memory")).toHaveLength(4 - n);
    passEffectsStack(game);
    expect(object(p.card(lumberingSteed)).zone).toBe("field");
  });
