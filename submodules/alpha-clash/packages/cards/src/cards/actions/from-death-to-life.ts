import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/from-death-to-life.generated.ts";
export const FromDeathToLife = defineCard(acPrintedCard, {
  sacrificeCostReduction: { max: 1, color: "white", perCard: "specificResources" },
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: {
        type: "card",
        zones: ["oblivion"],
        cardTypes: ["clash"],
        controller: "friendly",
        chosen: true,
        costAtMost: 5,
        excludeKeywords: ["unrivaled"],
      },
      destination: "clash",
    },
    { type: "banish", target: { type: "self" } },
  ],
});
