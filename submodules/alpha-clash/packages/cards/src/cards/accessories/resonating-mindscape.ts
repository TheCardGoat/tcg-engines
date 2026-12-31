import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/resonating-mindscape.generated.ts";

export const ResonatingMindscape = defineCard(acPrintedCard, {
  effects: [
    {
      type: "gainKeyword",
      target: {
        type: "card",
        zones: ["clash"],
        controller: "friendly",
        cardTypes: ["clash"],
        chosen: true,
      },
      keyword: "resonance",
      duration: "endOfTurn",
    },
  ],
});
