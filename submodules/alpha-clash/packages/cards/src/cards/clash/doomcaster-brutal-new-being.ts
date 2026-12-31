import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/doomcaster-brutal-new-being.generated.ts";

export const DoomcasterBrutalNewBeing = defineCard(acPrintedCard, {
  keywords: ["breakthrough", "brutal"],
  keywordValues: { brutal: 3 },
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Defeat: Send a friendly Clashground to Oblivion to reenter engaged when this reaches Oblivion.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            zones: ["clashground"],
            controller: "friendly",
            cardTypes: ["clashground"],
            limit: 1,
          },
        },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [{ type: "returnEngagedAfterDefeat" }],
        },
      ],
    },
  ],
});
