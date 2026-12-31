//
// Sonoro, the Awakened Breaker (ac-ac1-035) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sonoro-the-awakened-breaker.generated.ts";

export const SonoroTheAwakenedBreaker = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "This card gets +1/+1 until end of turn, and you draw one card.",
      trigger: {
        event: "attackDeclared",
      },
      condition: {
        type: "isAttacker",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "self",
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
        {
          type: "draw",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
