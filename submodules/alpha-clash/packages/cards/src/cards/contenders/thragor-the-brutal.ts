import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/thragor-the-brutal.generated.ts";

export const ThragorTheBrutal = defineCard(acPrintedCard, {
  symbols: ["sentinel"],
  abilities: [
    {
      kind: "static",
      healthThreshold: 30,
      text: "On the first clash damage each turn, diminish one and prevent the number of specific resources on it.",
      diminishToPreventFirstClashDamage: true,
    },
    {
      kind: "triggered",
      text: "When attacking with fewer Clash cards, get +1/+1 and Brutal 1 this clash.",
      trigger: { event: "attackDeclared" },
      healthThreshold: 20,
      condition: {
        type: "compareCounts",
        left: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
        right: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
        operator: "lt",
      },
      effects: [
        {
          type: "modifyStats",
          target: { type: "source" },
          attack: 1,
          defense: 1,
          duration: "endOfClash",
        },
        {
          type: "gainKeyword",
          target: { type: "source" },
          keyword: "brutal",
          value: 1,
          duration: "endOfClash",
        },
      ],
    },
  ],
});
