//
// Genesis, Changing Plans (ac-ac4-094) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/genesis-changing-plans.generated.ts";

export const GenesisChangingPlans = defineCard(acPrintedCard, {
  keywords: ["interception"],
  abilities: [
    {
      kind: "triggered",
      text: "Put this card into your Resource Zone engaged.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "source" },
          destination: "resource",
          enterEngaged: true,
          amount: 1,
        },
      ],
    },
  ],
});
