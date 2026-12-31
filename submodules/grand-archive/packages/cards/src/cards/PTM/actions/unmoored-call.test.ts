import {
  answerDecision,
  advanceToMain,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { unmooredCall } from "./unmoored-call.ts";
import { proveRecollectionDraw } from "../../../testing/recollection-draw.ts";

/** @covers etobC7HEHw-a1
 * @covers etobC7HEHw-a3
 */
describe("unmooredCall draw", () => {
  proveRecollectionDraw(unmooredCall, true);
});

/** @covers etobC7HEHw-a2 */
for (const cost of [0, 2, 3, 7])
  it(`rests each new object with printed reserve cost ${cost} only during the chosen turn`, () => {
    const { p, q, game, pay, object } = cardScenario(unmooredCall, {
      reserve: 6,
      zones: { hand: [unmooredCall, blitzMage], "main-deck": copies(7) },
      opponent: {
        field: [blitzMage],
        hand: [blitzMage, blitzMage, ...copies(7)],
        "main-deck": copies(5),
      },
    });
    const existing = q.card(blitzMage, { zone: "field" }),
      incoming = q.cards(blitzMage, { zone: "hand" }),
      free = q.cards(woodlandSquirrels)[0]!;
    advanceToPhase(game, q.id, "recollection");
    q.pass();
    p.activate(unmooredCall, { reservePayment: pay(3) });
    passEffectsStack(game);
    for (const wrong of [-1, 1.5])
      expect(() => answerDecision(game, "resolve-effect-choice", wrong)).toThrow();
    answerDecision(game, "resolve-effect-choice", cost);
    passEffectsStack(game);
    advanceToMain(game, q.id);
    expect(object(existing).states.has("rested")).toBe(false);
    q.activate(free);
    passEffectsStack(game);
    expect(object(free).states.has("rested")).toBe(cost === 0);
    for (const card of incoming) {
      q.activate(card, {
        reservePayment: q
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 3)
          .map((ref) => ({ kind: "card", cardId: ref.objectId })),
      });
      passEffectsStack(game);
      expect(object(card).states.has("rested")).toBe(cost === 3);
    }
    advanceToMain(game, p.id);
    p.activate(blitzMage, { reservePayment: pay(3) });
    passEffectsStack(game);
    expect(object(p.card(blitzMage)).states.has("rested")).toBe(false);
  });
