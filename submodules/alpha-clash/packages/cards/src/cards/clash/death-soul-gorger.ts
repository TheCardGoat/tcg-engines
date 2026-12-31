import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-soul-gorger.generated.ts";

export const DeathSoulGorger = defineCard(acPrintedCard, {
  keywords: ["interception"],
  abilities: [
    {
      kind: "static",
      text: "Recover 1 after a Clash was sent this turn.",
      condition: {
        type: "sentToOblivionCount",
        controller: "any",
        clashOnly: true,
        comparison: { operator: "gte", value: 1 },
      },
      grantKeyword: { target: { type: "self" }, keyword: "recover", value: 1 },
    },
  ],
});
