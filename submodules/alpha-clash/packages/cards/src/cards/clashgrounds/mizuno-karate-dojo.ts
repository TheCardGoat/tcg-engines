//
// Mizuno Karate Dojo (ac-ac4-062) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/mizuno-karate-dojo.generated.ts";

export const MizunoKarateDojo = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "At the end of your turn, target Contender gains one health.",
      trigger: {
        event: "endOfTurn",
      },
      effects: [
        {
          type: "gainHealth",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
