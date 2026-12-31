//
// Haven's Pocket Dimension (ac-ac2-075) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/haven-s-pocket-dimension.generated.ts";

export const HavenSPocketDimension = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever a Clash card you control is defeated or sent to Oblivion, put one Collection Counter on this card.",
      trigger: {
        event: "defeated",
      },
      observer: {
        controller: "friendly",
      },
      effects: [
        {
          type: "addCounters",
          target: {
            type: "self",
          },
          counter: "collection",
          amount: 1,
        },
      ],
    },
  ],
});
