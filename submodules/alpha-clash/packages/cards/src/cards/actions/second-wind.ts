import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/second-wind.generated.ts";
const target = {
  type: "declared",
  index: 0,
  selector: {
    type: "card",
    controller: "any",
    zones: ["clash"],
    cardTypes: ["clash"],
    costAtMost: 3,
  },
} as const;
export const SecondWind = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target },
      then: [
        { type: "ready", target },
        {
          type: "conditional",
          condition: {
            type: "cardCount",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["contender", "clash"],
              nameIncludes: "Windhoof",
            },
            comparison: { operator: "gte", value: 1 },
          },
          then: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});
