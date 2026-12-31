import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { sevenOfHearts } from "../../PTM/allies/seven-of-hearts.ts";
import { sixOfSpades } from "../../PTM/allies/six-of-spades.ts";
import { fiveOfSpades } from "../../DTR/allies/five-of-spades.ts";
import { fourOfSpades } from "../../DTR/allies/four-of-spades.ts";
import { threeOfSpades } from "../../DTR/allies/three-of-spades.ts";
import { twoOfSpades } from "../../DTR/allies/two-of-spades.ts";
import { rougeAceOfHearts } from "../../PRD/allies/rouge-ace-of-hearts.ts";
import { tableStraight } from "./table-straight.ts";
import { it, expect } from "vitest";

/** @covers 57WTJAiXLr-a1 */
for (const [length, draws] of [
  [0, 0],
  [1, 0],
  [2, 1],
  [3, 1],
  [4, 1],
  [5, 2],
  [6, 2],
  [7, 3],
] as const)
  it(`uses the longest consecutive run across allies and revealed cards, length=${length}`, () => {
    const sequence = [
      rougeAceOfHearts,
      twoOfSpades,
      threeOfSpades,
      fourOfSpades,
      fiveOfSpades,
      sixOfSpades,
      sevenOfHearts,
    ];
    const { game, p, q, pay } = cardScenario(tableStraight, {
      reserve: 3,
      zones: {
        field: sequence.slice(0, Math.min(length, 2)),
        hand: [tableStraight],
        memory: [...sequence.slice(2), fourOfSpades],
        "main-deck": copies(6),
      },
      opponent: { field: sequence },
    });
    const deck = p.zone("main-deck"),
      memory = p.zone("memory"),
      revealed = memory.slice(0, Math.max(0, length - 2));
    if (length >= 4) revealed.push(memory.at(-1)!);
    p.activate(tableStraight, { reservePayment: pay(3) });
    passEffectsStack(game);
    const ids = revealed.map((c) => c.objectId).reverse();
    for (const wrong of [
      [q.card(twoOfSpades).objectId],
      [p.zone("memory").at(-1)!.objectId],
      [memory[0]!.objectId, memory[0]!.objectId],
    ])
      expect(() => answerDecision(game, "resolve-effect-choice", wrong)).toThrow();
    answerDecision(game, "resolve-effect-choice", ids);
    passEffectsStack(game);
    expect(p.zone("hand")).toEqual(deck.slice(0, draws));
    expect(p.zone("main-deck")).toEqual(deck.slice(draws));
    expect(p.zone("memory")).toHaveLength(3 + memory.length);
  });
