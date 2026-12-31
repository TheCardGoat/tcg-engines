//
// Essence Harvest (ac-ac6-061) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/essence-harvest.generated.ts";

export const EssenceHarvest = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Send target ready Clash card you control to Oblivion. If you do, your Contender gains two health.",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            status: "ready",
            chosen: true,
          },
        },
        {
          type: "gainHealth",
          controller: "friendly",
          amount: 2,
        },
      ],
    },
  ],
});
