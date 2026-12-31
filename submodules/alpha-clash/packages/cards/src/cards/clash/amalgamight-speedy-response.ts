import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-speedy-response.generated.ts";

export const AmalgamightSpeedyResponse = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["sentinel"] }],
  abilities: [
    {
      kind: "static",
      text: "Activate Graft during Counter - Attack windows.",
      graftAsCounterAttack: true,
    },
    {
      kind: "triggered",
      text: "When you resolve a Graft ability, give its host +1/+1 this turn.",
      trigger: { event: "grafted" },
      effects: [
        {
          type: "modifyStats",
          target: { type: "eventCard", zones: ["clash"] },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
