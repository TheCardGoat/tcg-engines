import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/syndicate-members-sinister-enjoyment.generated.ts";

export const SyndicateMembersSinisterEnjoyment = defineCard(acPrintedCard, {
  manifestCost: {
    kind: "return",
    amount: 1,
    target: {
      type: "card",
      controller: "friendly",
      cardTypes: ["accessory"],
      subtypes: ["relic"],
      zones: ["accessory"],
    },
  },
  abilities: [
    {
      kind: "triggered",
      text: "Accumulate on entry.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "accumulate" }],
    },
  ],
});
