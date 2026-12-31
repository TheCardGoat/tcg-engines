import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/fortification.generated.ts";
const target = {
  type: "card",
  controller: "friendly",
  cardTypes: ["clash"],
  zones: ["clash"],
  affiliations: ["harbinger"],
  chosen: true,
} as const;
export const Fortification = defineCard(acPrintedCard, {
  effects: [
    { type: "gainKeyword", target, keyword: "undisputed", duration: "endOfTurn" },
    {
      type: "conditional",
      condition: { type: "targetNameIncludes", name: "Conquest" },
      then: [{ type: "modifyStats", target, attack: 1, duration: "endOfTurn" }],
    },
  ],
});
