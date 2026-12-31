import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/auspicious-flight.generated.ts";
export const AuspiciousFlight = defineCard(acPrintedCard, {
  effects: [
    {
      type: "gainKeyword",
      target: { type: "contender", controller: "friendly" },
      keyword: "flight",
      duration: "endOfTurn",
    },
    {
      type: "conditional",
      condition: {
        type: "cardCount",
        target: { type: "card", controller: "friendly", symbols: ["dragon"] },
        comparison: { operator: "gte", value: 1 },
      },
      then: [
        {
          type: "modifyStats",
          target: { type: "contender", controller: "friendly" },
          attack: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
