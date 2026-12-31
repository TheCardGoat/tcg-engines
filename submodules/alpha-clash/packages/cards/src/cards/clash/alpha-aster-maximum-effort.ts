import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/alpha-aster-maximum-effort.generated.ts";

export const AlphaAsterMaximumEffort = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Awe Factor 2 for your first multicolored Alpha or Harbinger Clash play this turn.",
      grantKeyword: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          firstClashPlayed: "multicolorAlphaOrHarbinger",
        },
        keyword: "awe-factor",
        value: 2,
      },
    },
  ],
});
