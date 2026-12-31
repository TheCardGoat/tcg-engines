import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/hunker-down.generated.ts";

export const HunkerDown = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
      defense: { type: "declaredX" },
      duration: "endOfTurn",
    },
  ],
});
