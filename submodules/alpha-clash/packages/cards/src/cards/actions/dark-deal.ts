import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/dark-deal.generated.ts";
export const DarkDeal = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [
        {
          type: "modifyStats",
          target: {
            type: "declared",
            index: 0,
            selector: {
              type: "card",
              cardTypes: ["clash"],
              zones: ["clash"],
              affiliations: ["harbinger"],
            },
          },
          attack: 2,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
    {
      type: "conditional",
      condition: { type: "portal", open: false },
      then: [
        {
          type: "modifyStats",
          target: {
            type: "declared",
            index: 1,
            selector: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
          },
          attack: 0,
          defense: -2,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
