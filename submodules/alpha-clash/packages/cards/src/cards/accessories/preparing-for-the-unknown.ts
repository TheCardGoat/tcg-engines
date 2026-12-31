//
// Preparing for the Unknown (ac-ac7-095) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/preparing-for-the-unknown.generated.ts";

export const PreparingForTheUnknown = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When you play an Action, Engage: The next Action you play this turn costs W less.",
      trigger: {
        event: "cardPlayed",
        cardType: "action",
      },
      // "When YOU play an Action": watch this controller's own plays only.
      observer: {
        controller: "friendly",
      },
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      effects: [
        {
          type: "nextCostReduction",
          controller: "friendly",
          amount: 1,
          color: "white",
        },
      ],
    },
  ],
});
