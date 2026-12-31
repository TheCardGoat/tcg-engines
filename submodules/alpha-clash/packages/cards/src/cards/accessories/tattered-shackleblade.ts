//
// Tattered Shackleblade (ac-ac4-056) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
const hand = { type: "card", zones: ["hand"], controller: "friendly" } as const;
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/tattered-shackleblade.generated.ts";

export const TatteredShackleblade = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only a Pestilence Contender.",
    host: { type: "card", cardTypes: ["contender"], nameIncludes: "Pestilence" },
  },
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Clash Buffs cannot target this Contender.",
      targetGuard: { target: { type: "self" }, clashBuffsOnly: true },
    },
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Grant Pestilence an attack trigger.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "attackDeclared" },
          text: "Draw one. Discard any number. Gain that much attack this turn.",
          effects: [
            { type: "draw", controller: "friendly", amount: 1 },
            {
              type: "selectCards",
              target: hand,
              min: 0,
              max: { type: "count", target: hand },
              prompt: "Discard any number for +1/+0 each",
              then: [
                { type: "discardSelected" },
                {
                  type: "modifyStats",
                  target: { type: "self" },
                  attack: { type: "discardedCount" },
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
