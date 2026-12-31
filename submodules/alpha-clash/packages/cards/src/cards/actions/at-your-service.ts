import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/at-your-service.generated.ts";
const friendly = {
  type: "declared",
  index: 0,
  selector: { type: "card", zones: ["resource"], controller: "friendly" },
} as const;
const opposing = {
  type: "declared",
  index: 1,
  selector: { type: "card", zones: ["resource"], controller: "opponent" },
} as const;
export const AtYourService = defineCard(acPrintedCard, {
  effects: [
    { type: "returnToDeckBottom", target: friendly, additionalTargets: [opposing] },
    {
      type: "conditional",
      condition: { type: "movedCountAtLeast", value: 2 },
      then: [{ type: "putTopIntoResource", controller: "any", amount: 1, engaged: true }],
    },
  ],
});
