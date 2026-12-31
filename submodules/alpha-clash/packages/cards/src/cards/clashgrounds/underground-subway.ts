//
// Underground Subway (ac-ac2-005) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/underground-subway.generated.ts";

export const UndergroundSubway = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Each player reveals the top two cards of their deck. Each player must then add one of the revealed cards to their hand and put the other on the bottom of their deck.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "tutor",
          controller: "any",
          target: {
            type: "card",
            controller: "any",
            zones: ["deck"],
          },
          destination: "hand",
          amount: 2,
        },
      ],
    },
  ],
});
