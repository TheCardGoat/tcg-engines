import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/gwenael-merciful-progenitor.generated.ts";

export const GwenaelMercifulProgenitor = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  deckRestrictions: [{ symbols: ["savior"] }],
  abilities: [
    {
      kind: "triggered",
      text: "If you have up to four cards in hand, may give target Contender one health at turn start.",
      trigger: { event: "startOfTurn" },
      optional: true,
      condition: {
        type: "cardCount",
        target: { type: "card", zones: ["hand"], controller: "friendly" },
        comparison: { operator: "lte", value: 4 },
      },
      effects: [
        {
          type: "gainHealth",
          target: { type: "contender", controller: "any", chosen: true },
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
