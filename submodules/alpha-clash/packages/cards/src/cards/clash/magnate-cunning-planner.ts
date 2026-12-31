//
// Magnate, Cunning Planner (ac-ac1-028) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-cunning-planner.generated.ts";

export const MagnateCunningPlanner = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may draw one card.",
      trigger: {
        event: "defeated",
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
