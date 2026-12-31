import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/morac-the-desecrator.generated.ts";

export const MoracTheDesecrator = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  counterTags: ["counter-attack"],
  responseCondition: { type: "portal", open: true },
  ambushCost: {
    default: { total: 2, pips: { black: 2 } },
    onEntry: [
      {
        type: "bindTarget",
        binding: "ground",
        target: { type: "card", zones: ["clashground"], cardTypes: ["clashground"], chosen: true },
      },
      {
        type: "modifyStats",
        target: { type: "self" },
        attack: { type: "boundProperty", binding: "ground", property: "resourceCostTotal" },
        duration: "endOfClash",
      },
    ],
  },
  abilities: [],
});
