import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/swarm-tactics.generated.ts";
export const SwarmTactics = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayCardType", cardType: "clash", opponentOnly: true },
  effects: [
    {
      type: "createTokens",
      controller: "friendly",
      amount: { type: "answeredPlayInitialCost" },
      token: {
        name: "War Minion",
        cardType: "clash",
        colors: ["red"],
        affiliation: "harbinger",
        attack: 1,
        defense: 1,
      },
    },
  ],
});
