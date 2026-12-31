import { ILLICIT_GOODS } from "../../authoring/tokens.ts";
import { enemyAccessories } from "../../authoring/nexus.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/percival-dispatching-reinforcements.generated.ts";

export const PercivalDispatchingReinforcements = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["sentinel"] }],
  abilities: [
    {
      kind: "triggered",
      text: "Create enemy Goods, then choose a cheap Accessory to take.",
      trigger: { event: "enterPlay" },
      effects: [
        { type: "createTokens", token: ILLICIT_GOODS, controller: "opponent", amount: 1 },
        {
          type: "selectCards",
          target: { ...enemyAccessories, costAtMost: 2, excludeKeywords: ["unrivaled"] },
          prompt: "Take control of an enemy Accessory?",
          min: 0,
          max: 1,
          then: [{ type: "takeControl", target: { type: "selected" } }],
        },
      ],
    },
  ],
});
