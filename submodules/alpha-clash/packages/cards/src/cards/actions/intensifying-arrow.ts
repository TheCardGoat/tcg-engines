import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/intensifying-arrow.generated.ts";

export const IntensifyingArrow = defineCard(acPrintedCard, {
  effects: [
    {
      type: "selectCards",
      target: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
      min: 1,
      max: 1,
      then: [{ type: "empower", target: { type: "selected" } }],
    },
  ],
  abilities: [
    {
      kind: "static",
      text: "The attached card takes double Clash damage.",
      doubleClashDamageToHost: true,
    },
  ],
});
