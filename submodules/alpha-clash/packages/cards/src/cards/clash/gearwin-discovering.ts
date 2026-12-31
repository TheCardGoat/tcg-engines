import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/gearwin-discovering.generated.ts";

export const GearwinDiscovering = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["savior"] }],
  keywords: ["restore"],
  keywordValues: { restore: 2 },
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "diminished" },
      text: "Discover: A friendly Clash card gets Restore 2 until the end of your next turn.",
      effects: [
        {
          type: "gainKeyword",
          keyword: "restore",
          value: 2,
          target: {
            type: "card",
            zones: ["clash"],
            controller: "friendly",
            cardTypes: ["clash"],
            chosen: true,
          },
          duration: "endOfGrantedNextTurn",
        },
      ],
    },
  ],
});
