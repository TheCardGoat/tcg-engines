//
// International Space Station (ac-ac2-052) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/international-space-station.generated.ts";

export const InternationalSpaceStation = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When this card leaves play, each player draws one card.",
      trigger: {
        event: "leavesPlay",
      },
      effects: [
        {
          type: "draw",
          controller: "any",
          amount: 1,
        },
      ],
    },
  ],
});
