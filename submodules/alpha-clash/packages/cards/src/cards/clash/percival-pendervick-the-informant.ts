import { ILLICIT_GOODS } from "../../authoring/tokens.ts";
import { enemyAccessories, outnumbered } from "../../authoring/nexus.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/percival-pendervick-the-informant.generated.ts";

export const PercivalPendervickTheInformant = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Create enemy Goods for each specific resource before taking the Accessory.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "bindTarget",
          binding: "incoming",
          target: { ...enemyAccessories, excludeKeywords: ["unrivaled"], chosen: true },
        },
        {
          type: "createTokens",
          token: ILLICIT_GOODS,
          controller: "opponent",
          amount: { type: "boundProperty", binding: "incoming", property: "specificResourceCost" },
        },
        { type: "takeControl", target: { type: "bound", binding: "incoming" } },
      ],
    },
    {
      kind: "triggered",
      text: "Gain Undisputed when attacking with fewer Accessories.",
      trigger: { event: "attackDeclared" },
      condition: outnumbered,
      recheckConditionOnResolution: true,
      effects: [
        {
          type: "gainKeyword",
          keyword: "undisputed",
          target: { type: "self" },
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
