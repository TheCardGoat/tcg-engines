import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/lava-blitz.generated.ts";
export const LavaBlitz = defineCard(acPrintedCard, {
  selfCostIncrease: {
    color: "black",
    amount: { type: "count", target: { type: "card", controller: "friendly", zones: ["hand"] } },
  },
  effects: [
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [
        { type: "discardHand", controller: "any" },
        { type: "draw", controller: "any", amount: 5 },
      ],
    },
  ],
});
