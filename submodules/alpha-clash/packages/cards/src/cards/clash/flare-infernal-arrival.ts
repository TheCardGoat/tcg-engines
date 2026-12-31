//
// Flare, Infernal Arrival (ac-ac3-116) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/flare-infernal-arrival.generated.ts";

export const FlareInfernalArrival = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [
    {
      kind: "triggered",
      text: "Deal two damage to target Clash card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            chosen: true,
          },
          amount: 2,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
