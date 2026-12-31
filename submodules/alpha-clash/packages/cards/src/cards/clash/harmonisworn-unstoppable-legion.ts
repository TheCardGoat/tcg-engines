import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/harmonisworn-unstoppable-legion.generated.ts";

export const HarmoniswornUnstoppableLegion = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: acPrintedCard.text,
      condition: {
        type: "cardCount",
        target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
        comparison: { operator: "gte", value: 3 },
      },
      grantKeyword: { target: { type: "self" }, keyword: "undisputed" },
    },
  ],
});
