import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/percival-pendervick-shifting-dimensions.generated.ts";

export const PercivalPendervickShiftingDimensions = defineCard(acPrintedCard, {
  keywords: ["irrefutable", "unrivaled"],
  abilities: [
    {
      kind: "triggered",
      text: "Ready and take an enemy Clash card or Accessory, then give Percival to that player.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "takeControl",
          ready: true,
          target: {
            type: "card",
            zones: ["clash", "accessory"],
            cardTypes: ["clash", "accessory"],
            controller: "opponent",
            chosen: true,
          },
        },
        { type: "takeControl", recipient: "opponent", target: { type: "source" } },
      ],
    },
    {
      kind: "triggered",
      text: "On defeat, the controller loses three health.",
      trigger: { event: "defeated" },
      effects: [{ type: "loseHealth", controller: "friendly", amount: 3 }],
    },
  ],
});
