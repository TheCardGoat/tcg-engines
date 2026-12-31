import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/doomcaster-fallen-one.generated.ts";

export const DoomcasterFallenOne = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["sentinel"] }],
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "Conquer: Gain Safeguard.",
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
      grantKeyword: { target: { type: "self" }, keyword: "safeguard" },
    },
    {
      kind: "static",
      text: "Opponents cannot play a cheaper Clashground than the current one.",
      restrictCheaperEnemyClashgrounds: true,
    },
    {
      kind: "static",
      text: "While engaged this gets Daunting.",
      condition: { type: "selfReady", ready: false },
      grantKeyword: { target: { type: "self" }, keyword: "daunting" },
    },
  ],
});
