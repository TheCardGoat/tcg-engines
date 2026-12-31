import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/lord-krung-silent-berserker.generated.ts";

export const LordKrungSilentBerserker = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  counterTags: ["counter-attack"],
  responseCondition: { type: "portal", open: true },
  ambushCost: { default: { total: 4, pips: { black: 4 } }, reducePerAmbush: "black" },
  abilities: [
    {
      kind: "static",
      text: "Gain Interception with the Portal open.",
      condition: { type: "portal", open: true },
      grantKeyword: { target: { type: "self" }, keyword: "interception" },
    },
  ],
});
