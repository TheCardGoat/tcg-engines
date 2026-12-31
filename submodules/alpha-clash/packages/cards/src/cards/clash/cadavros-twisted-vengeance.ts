//
// Cadavros, Twisted Vengeance (ac-ac6-050) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cadavros-twisted-vengeance.generated.ts";

export const CadavrosTwistedVengeance = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may send target Clash card to Oblivion. If you do, your Contender loses X health where X is the initial resource cost of that card.",
      trigger: {
        event: "defeated",
      },
      optional: true,
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            chosen: true,
          },
          bind: "swept",
        },
        {
          type: "loseHealth",
          controller: "friendly",
          amount: {
            type: "boundProperty",
            binding: "swept",
            property: "resourceCostTotal",
          },
        },
      ],
    },
  ],
});
