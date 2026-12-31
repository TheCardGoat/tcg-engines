//
// Clarity's Dagger (ac-ac1-063) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/clarity-s-dagger.generated.ts";

export const ClaritySDagger = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Your Contender gains one health.",
      trigger: {
        event: "enterPlay",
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
