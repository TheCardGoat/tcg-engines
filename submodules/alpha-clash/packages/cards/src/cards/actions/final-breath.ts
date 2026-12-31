import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/final-breath.generated.ts";
export const FinalBreath = defineCard(acPrintedCard, {
  effects: [
    {
      type: "playClashFromOblivion",
      target: { type: "card", cardTypes: ["clash"], zones: ["oblivion"], controller: "friendly" },
      additionalResourceCost: { total: 1, pips: { white: 1 } },
      banishOnLeave: true,
      banishAtEndOfTurn: true,
    },
  ],
});
