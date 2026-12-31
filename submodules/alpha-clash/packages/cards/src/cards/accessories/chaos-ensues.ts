import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/chaos-ensues.generated.ts";

export const ChaosEnsues = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Your Contender loses one health.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "loseHealth", controller: "friendly", amount: 1 }],
    },
    {
      kind: "static",
      text: "Replace your Draw Step draw with diminish two, take one, and lose one health.",
      expansionDrawReplacement: [
        { type: "diminishPick", amount: 2, pick: 1 },
        { type: "loseHealth", controller: "friendly", amount: 1 },
      ],
    },
  ],
});
