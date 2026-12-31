//
// Cao Ling, Graceful Adept (ac-ac3-062) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cao-ling-graceful-adept.generated.ts";

export const CaoLingGracefulAdept = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "This card gets +2/+0 as long as an opponent controls two or more Traps.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "opponent",
          cardTypes: ["accessory"],
          subtypes: ["trap"],
          zones: ["accessory"],
        },
        comparison: {
          operator: "gte",
          value: 2,
        },
      },
      statMod: {
        target: {
          type: "self",
        },
        attack: 2,
        defense: 0,
      },
    },
  ],
});
