//
// Gur, the Silent Stalker (ac-ac3-008) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/gur-the-silent-stalker.generated.ts";

export const GurTheSilentStalker = defineCard(acPrintedCard, {
  keywords: ["interception"],
  abilities: [
    {
      kind: "triggered",
      text: "When a Clash card you control with Necrotic is defeated, you may return a Clash card with Ambush from your Oblivion to your hand.",
      trigger: {
        event: "defeated",
      },
      observer: {
        controller: "friendly",
        keywords: ["necrotic"],
      },
      optional: true,
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            keywords: ["ambush"],
            zones: ["oblivion"],
          },
          destination: "hand",
          amount: 1,
        },
      ],
    },
  ],
});
