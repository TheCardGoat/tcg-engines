import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/doomcaster-slightly-distracted.generated.ts";

export const DoomcasterSlightlyDistracted = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Conquer: Gain Brutal 2.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clashground"],
          controller: "friendly",
          cardTypes: ["clashground"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      grantKeyword: { target: { type: "self" }, keyword: "brutal", value: 2 },
    },
    {
      kind: "triggered",
      text: "When you play a Clashground, distract target opposing Clash card.",
      trigger: { event: "cardPlayed" },
      observer: { controller: "friendly", cardTypes: ["clashground"] },
      effects: [
        {
          type: "distract",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
  ],
});
