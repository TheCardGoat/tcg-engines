import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/for-the-discarded.generated.ts";
const target = {
  type: "card",
  cardTypes: ["clash"],
  zones: ["clash"],
  affiliations: ["discarded"],
} as const;
export const ForTheDiscarded = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [{ type: "modifyStats", target, attack: 1, defense: 1, duration: "endOfTurn" }],
    },
    {
      type: "conditional",
      condition: { type: "portal", open: false },
      then: [{ type: "modifyStats", target, attack: 0, defense: 1, duration: "endOfTurn" }],
    },
  ],
});
