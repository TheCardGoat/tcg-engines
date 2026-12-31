//
// Haven, Provoked (ac-ac2-083) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-provoked.generated.ts";

export const HavenProvoked = defineCard(acPrintedCard, {
  keywords: ["safeguard"],
  abilities: [
    {
      kind: "static",
      text: "This card gets +1/+0 for each [Haven] Clash card you control.",
      statMod: {
        target: {
          type: "self",
        },
        attack: {
          type: "count",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            nameIncludes: "Haven",
            zones: ["clash"],
          },
        },
      },
    },
  ],
});
