import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/abatement.generated.ts";
export const Abatement = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
      },
      attack: -4,
      defense: -4,
      duration: "endOfTurn",
    },
    {
      type: "conditional",
      condition: { type: "portal", open: false },
      then: [
        {
          type: "suppressAbilities",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            attacking: true,
            chosen: true,
          },
        },
      ],
    },
  ],
});
