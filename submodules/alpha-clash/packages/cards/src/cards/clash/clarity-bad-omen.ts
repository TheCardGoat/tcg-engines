import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-bad-omen.generated.ts";

export const ClarityBadOmen = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "Opponents must engage one resource per card drawn by their effects outside the Draw Step.",
      drawCostForOpponent: { total: 1 },
    },
  ],
});
