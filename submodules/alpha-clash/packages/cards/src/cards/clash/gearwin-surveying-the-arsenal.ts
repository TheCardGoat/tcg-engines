//
// Gearwin, Surveying the Arsenal (ac-ac7-154) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/gearwin-surveying-the-arsenal.generated.ts";

export const GearwinSurveyingTheArsenal = defineCard(acPrintedCard, {
  keywords: ["observant"],
  abilities: [
    {
      kind: "triggered",
      text: "Whenever you Discover, this card gets +2/+2 until the start of your next turn.",
      trigger: {
        event: "discoverResolved",
      },
      observer: {
        controller: "friendly",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "self",
          },
          attack: 2,
          defense: 2,
          duration: "startOfGrantedNextTurn",
        },
      ],
    },
  ],
});
