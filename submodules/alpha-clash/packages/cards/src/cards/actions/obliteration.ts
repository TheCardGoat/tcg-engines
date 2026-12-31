import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/obliteration.generated.ts";
export const Obliteration = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: { type: "card", cardTypes: ["clashground"], zones: ["clashground"], chosen: true },
    },
  ],
});
