import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/devastating-strikes.generated.ts";

export const DevastatingStrikes = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Gain two health when you play an Action other than a Clash Buff.",
      trigger: { event: "cardPlayed" },
      observer: { controller: "friendly", cardTypes: ["action"], excludeSubtypes: ["clash-buff"] },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 2 }],
    },
  ],
});
