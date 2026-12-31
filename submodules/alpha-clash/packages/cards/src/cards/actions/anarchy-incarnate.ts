import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/anarchy-incarnate.generated.ts";

export const AnarchyIncarnate = defineCard(acPrintedCard, {
  manifestCost: {
    kind: "banish",
    amount: 3,
    target: { type: "card", controller: "friendly", zones: ["oblivion"], colorless: true },
  },
  effects: [{ type: "gainHealth", amount: 6, controller: "friendly" }],
});
