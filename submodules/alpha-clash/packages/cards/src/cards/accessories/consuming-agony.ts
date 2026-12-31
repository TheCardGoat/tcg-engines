import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/consuming-agony.generated.ts";

export const ConsumingAgony = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "Maximum hand size four. Replace each player's normal draw with drawing up to four cards in hand.",
      normalDrawToHandSize: 4,
    },
    {
      kind: "triggered",
      text: "At the start of your turn your Contender loses one health.",
      trigger: { event: "startOfTurn" },
      effects: [{ type: "loseHealth", controller: "friendly", amount: 1 }],
    },
  ],
});
