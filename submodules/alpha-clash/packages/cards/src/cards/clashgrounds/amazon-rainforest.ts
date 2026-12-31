//
// Amazon Rainforest (ac-ac1-025) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/amazon-rainforest.generated.ts";

export const AmazonRainforest = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Each player draws an additional card in their Expansion Draw Step, then discards a card.",
      expansionDrawExtra: 1,
      expansionDiscard: 1,
    },
    {
      kind: "triggered",
      text: "Draw one card.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "draw",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
