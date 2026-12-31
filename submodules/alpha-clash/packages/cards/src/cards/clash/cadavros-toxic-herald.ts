import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cadavros-toxic-herald.generated.ts";

export const CadavrosToxicHerald = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: acPrintedCard.text,
      trigger: { event: "defeated" },
      effects: [
        { type: "loseHealth", controller: "friendly", amount: 1 },
        { type: "draw", controller: "friendly", amount: 1 },
      ],
    },
  ],
});
