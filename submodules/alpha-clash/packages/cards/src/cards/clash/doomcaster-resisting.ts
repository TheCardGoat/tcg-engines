import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/doomcaster-resisting.generated.ts";

export const DoomcasterResisting = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Victory: Reduce the next Clashground you play this turn by R, or RR after a Portal activation.",
      trigger: { event: "victory" },
      effects: [
        {
          type: "conditional",
          condition: { type: "portalActivatedThisTurn" },
          then: [
            {
              type: "nextCostReduction",
              controller: "friendly",
              cardTypes: ["clashground"],
              untilEndOfTurn: true,
              amount: 2,
              color: "red",
            },
          ],
          otherwise: [
            {
              type: "nextCostReduction",
              controller: "friendly",
              cardTypes: ["clashground"],
              untilEndOfTurn: true,
              amount: 1,
              color: "red",
            },
          ],
        },
      ],
    },
  ],
});
