import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/self-revealed.generated.ts";

export const SelfRevealed = defineCard(acPrintedCard, {
  effects: [
    {
      type: "copyClashUntilEndOfTurn",
      target: {
        type: "declared",
        index: 0,
        selector: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
      },
      original: {
        type: "declared",
        index: 1,
        selector: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
      },
    },
  ],
});
