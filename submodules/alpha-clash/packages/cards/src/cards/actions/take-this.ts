import { ILLICIT_GOODS } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/take-this.generated.ts";

export const TakeThis = defineCard(acPrintedCard, {
  effects: [
    {
      type: "bindTarget",
      binding: "incoming",
      target: { type: "card", zones: ["standby"], beingPlayed: true, chosen: true },
    },
    {
      type: "createTokens",
      token: ILLICIT_GOODS,
      target: { type: "bound", binding: "incoming" },
      amount: { type: "boundProperty", binding: "incoming", property: "specificResourceCost" },
    },
    {
      type: "returnToHand",
      target: { type: "bound", binding: "incoming" },
      preventSameNameThisTurn: true,
    },
  ],
});
