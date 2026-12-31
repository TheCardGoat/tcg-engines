import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/windhoof-arrows-flying.generated.ts";

export const WindhoofArrowsFlying = defineCard(acPrintedCard, {
  manifestCost: {
    kind: "discard",
    amount: 1,
    target: { type: "card", controller: "friendly", zones: ["hand"], nameIncludes: "Arrow" },
  },
});
