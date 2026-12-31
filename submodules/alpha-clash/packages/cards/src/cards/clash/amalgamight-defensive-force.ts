import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-defensive-force.generated.ts";

export const AmalgamightDefensiveForce = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Enter. Your next Harmonisworn Clash costs G less this turn.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "nextCostReduction",
          controller: "friendly",
          cardAlternatives: [{ cardTypes: ["clash"], characterName: "Harmonisworn" }],
          amount: 1,
          color: "green",
          untilEndOfTurn: true,
        },
      ],
    },
  ],
});
