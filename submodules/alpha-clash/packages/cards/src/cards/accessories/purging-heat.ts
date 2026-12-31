import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/purging-heat.generated.ts";
// v8 Appendix B and the AC4-023 FAQ replace "Then" with "If you do";
// the FAQ specifies that the first discard is an activation cost (602.1).
export const PurgingHeat = defineCard(acPrintedCard, {
  activationDiscard: { amount: 1, cardTypes: ["action", "accessory", "clashground", "contender"] },
  effects: [
    {
      type: "revealHand",
      target: { type: "declared", index: 0, selector: { type: "player", controller: "opponent" } },
    },
    {
      type: "selectCards",
      target: {
        type: "card",
        controller: "opponent",
        zones: ["hand"],
        cardTypes: ["action", "accessory", "clashground", "contender"],
      },
      min: 1,
      max: 1,
      then: [{ type: "discardSelected" }],
    },
  ],
});
