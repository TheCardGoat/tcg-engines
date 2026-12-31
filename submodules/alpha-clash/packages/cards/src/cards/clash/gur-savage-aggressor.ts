import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/gur-savage-aggressor.generated.ts";
export const GurSavageAggressor = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  counterTags: ["counter-play"],
  ambushCost: { default: { total: 0 } },
  responseCondition: { type: "portal", open: true },
  abilities: [],
});
