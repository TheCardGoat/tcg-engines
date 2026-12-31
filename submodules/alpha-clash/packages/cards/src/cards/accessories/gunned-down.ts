import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/gunned-down.generated.ts";
const target = {
  type: "card",
  cardTypes: ["clash"],
  zones: ["clash"],
  hasCounter: "bounty",
  chosen: true,
} as const;
export const GunnedDown = defineCard(acPrintedCard, {
  effects: [
    {
      type: "engage",
      target,
      thenIfEngaged: [{ type: "diminish", controller: "any", target, amount: 1 }],
    },
  ],
});
