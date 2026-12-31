import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/genesis-diabolical-villain.generated.ts";

export const GenesisDiabolicalVillain = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: acPrintedCard.text,
      trigger: { event: "enterPlay" },
      condition: { type: "playedFrom", zone: "resource" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
