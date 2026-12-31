import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/paul-doing-his-best.generated.ts";

export const PaulDoingHisBest = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: acPrintedCard.text,
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "any", amount: 1 }],
    },
  ],
});
