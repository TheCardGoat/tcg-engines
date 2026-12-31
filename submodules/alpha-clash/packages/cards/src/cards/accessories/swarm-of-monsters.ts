import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/swarm-of-monsters.generated.ts";
export const SwarmOfMonsters = defineCard(acPrintedCard, {
  responseCondition: {
    type: "allOf",
    conditions: [
      { type: "answeredPlayCardType", cardType: "clash", opponentOnly: true },
      {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["contender", "clash"],
          zones: ["contender", "clash"],
          affiliations: ["discarded"],
        },
        comparison: { operator: "gte", value: 1 },
      },
    ],
  },
  effects: [
    { type: "sendIncomingInsteadOfEntering" },
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [{ type: "preventClashBuffs", controller: "opponent", duration: "endOfTurn" }],
    },
  ],
});
