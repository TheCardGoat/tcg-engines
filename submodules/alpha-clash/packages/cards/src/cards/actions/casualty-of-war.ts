import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/casualty-of-war.generated.ts";
export const CasualtyOfWar = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
    },
    {
      type: "conditional",
      condition: { type: "movedCountAtLeast", value: 1 },
      then: [{ type: "draw", controller: "friendly", amount: 2 }, { type: "activatePortal" }],
    },
  ],
});
