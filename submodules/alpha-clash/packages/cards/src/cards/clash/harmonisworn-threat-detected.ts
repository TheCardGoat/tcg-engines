import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/harmonisworn-threat-detected.generated.ts";

export const HarmoniswornThreatDetected = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "The next Amalgamight Clash you play this turn costs U less.",
      effects: [
        {
          type: "nextCostReduction",
          controller: "friendly",
          cardAlternatives: [{ cardTypes: ["clash"], characterName: "Amalgamight" }],
          color: "blue",
          amount: 1,
          untilEndOfTurn: true,
        },
      ],
    },
  ],
});
