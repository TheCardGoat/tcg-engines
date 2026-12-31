import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/confiscate.generated.ts";
export const Confiscate = defineCard(acPrintedCard, {
  responseCondition: {
    type: "answeredPlayCardType",
    cardType: "accessory",
    subtypes: ["weapon"],
    opponentOnly: true,
  },
  effects: [
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [{ type: "returnIncomingInsteadOfEntering" }],
      otherwise: [
        {
          type: "onIncomingEnter",
          effects: [
            {
              type: "preventAttachment",
              target: { type: "eventCard" },
              hostTypes: ["clash"],
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});
