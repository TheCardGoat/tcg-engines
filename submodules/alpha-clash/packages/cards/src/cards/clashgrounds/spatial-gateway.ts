//
// Spatial Gateway (ac-ac2-004) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/spatial-gateway.generated.ts";

export const SpatialGateway = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may activate the Portal.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "activatePortal",
        },
      ],
    },
  ],
});
