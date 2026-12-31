import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/harmonisworn-threatening-presence.generated.ts";

export const HarmoniswornThreateningPresence = defineCard(acPrintedCard, {
  keywords: ["breakthrough"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Defeat: Send up to one target Accessory per keyword to Oblivion.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "declared",
            index: 0,
            optional: true,
            selector: { type: "card", zones: ["clash", "accessory"], cardTypes: ["accessory"] },
          },
          upToKeywordCount: true,
        },
      ],
    },
  ],
});
