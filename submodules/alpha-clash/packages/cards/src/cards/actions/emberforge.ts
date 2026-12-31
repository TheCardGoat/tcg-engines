import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/emberforge.generated.ts";
const eligible = {
  type: "card",
  controller: "friendly",
  zones: ["oblivion"],
  cardTypes: ["clash"],
  discardedThisTurn: true,
} as const;
const entered = { type: "selected", zones: ["clash"] } as const;
export const Emberforge = defineCard(acPrintedCard, {
  effects: [
    {
      type: "selectCards",
      targeted: true,
      target: eligible,
      min: 0,
      max: { type: "count", target: eligible },
      then: [
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "selected", zones: ["oblivion"] },
          destination: "clash",
          amount: { type: "selectedCount" },
          suppressUntilEndOfTurn: true,
        },
        { type: "loseHealth", controller: "friendly", amount: { type: "movedResourceCostTotal" } },
        { type: "preventAttacking", target: entered, duration: "endOfTurn" },
        { type: "banishOnLeave", target: entered, duration: "endOfTurn" },
      ],
    },
  ],
});
