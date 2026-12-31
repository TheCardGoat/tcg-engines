import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/crisis-averted.generated.ts";
export const CrisisAverted = defineCard(acPrintedCard, {
  effects: [
    {
      type: "returnToHand",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true, costAtMost: 3 },
    },
    {
      type: "conditional",
      condition: { type: "movedCountAtLeast", value: 1 },
      then: [
        { type: "optional", prompt: "Activate the Portal?", effects: [{ type: "activatePortal" }] },
      ],
    },
  ],
});
