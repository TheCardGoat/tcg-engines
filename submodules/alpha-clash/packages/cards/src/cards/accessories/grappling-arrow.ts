import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/grappling-arrow.generated.ts";
export const GrapplingArrow = defineCard(acPrintedCard, {
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: {
        type: "card",
        cardTypes: ["clashground"],
        zones: ["oblivion"],
        controller: "friendly",
        costAtMost: 2,
        chosen: true,
      },
      destination: "clashground",
    },
  ],
});
