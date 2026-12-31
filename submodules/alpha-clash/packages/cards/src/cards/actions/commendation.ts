import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/commendation.generated.ts";
const target = { type: "contenderOrClash", chosen: true } as const;
export const Commendation = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is an Alpha Hunter.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        cardTypes: ["contender"],
        zones: ["contender"],
        controller: "friendly",
        affiliations: ["alpha-hunter"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target },
      then: [
        { type: "modifyStats", target, attack: 1, defense: 1, duration: "endOfClash" },
        {
          type: "conditional",
          condition: { type: "isObstructor", target },
          then: [{ type: "modifyStats", target, attack: 1, defense: 1, duration: "endOfClash" }],
        },
        { type: "draw", controller: "friendly", amount: 1 },
        { type: "discard", controller: "friendly", amount: 1 },
      ],
    },
  ],
});
