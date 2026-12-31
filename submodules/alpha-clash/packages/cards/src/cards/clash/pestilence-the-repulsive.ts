//
// Pestilence, the Repulsive (ac-ac4-048) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-the-repulsive.generated.ts";

export const PestilenceTheRepulsive = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Discard one card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "discard",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
