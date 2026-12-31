import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-queen-of-the-dark.generated.ts";

export const DeathQueenOfTheDark = defineCard(acPrintedCard, {
  keywords: ["flight"],
  selfCostReduction: {
    optional: true,
    chooseCount: true,
    pips: {
      black: {
        type: "count",
        distinctNames: true,
        target: {
          type: "card",
          controller: "friendly",
          zones: ["oblivion"],
          cardTypes: ["clash"],
          characterName: "Death",
        },
      },
    },
  },
});
