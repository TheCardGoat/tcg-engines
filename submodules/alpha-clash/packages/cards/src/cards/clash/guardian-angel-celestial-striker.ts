import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/guardian-angel-celestial-striker.generated.ts";

export const GuardianAngelCelestialStriker = defineCard(acPrintedCard, {
  keywords: ["interception"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: Conquer: Swap attack and defense until end of clash.",
      trigger: { event: "attackDeclared" },
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clashground"],
          controller: "friendly",
          cardTypes: ["clashground"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      effects: [{ type: "switchStats", target: { type: "self" }, duration: "endOfClash" }],
    },
  ],
});
