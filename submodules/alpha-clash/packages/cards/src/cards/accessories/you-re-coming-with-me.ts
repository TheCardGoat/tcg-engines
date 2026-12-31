import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/you-re-coming-with-me.generated.ts";
export const YouReComingWithMe = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "declared",
        index: 0,
        selector: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
      },
    },
    {
      type: "conditional",
      condition: { type: "movedCountAtLeast", value: 1 },
      then: [
        {
          type: "sendToOblivion",
          target: {
            type: "declared",
            index: 1,
            selector: { type: "card", cardTypes: ["clash"], zones: ["clash"], attacking: true },
          },
        },
      ],
    },
  ],
});
