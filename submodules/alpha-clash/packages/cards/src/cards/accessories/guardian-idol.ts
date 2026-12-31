//
// Guardian Idol (ac-ac3-075) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/guardian-idol.generated.ts";

export const GuardianIdol = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Activate the Portal.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "activatePortal",
        },
      ],
    },
  ],
});
