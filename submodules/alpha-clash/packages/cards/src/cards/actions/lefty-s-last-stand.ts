import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/lefty-s-last-stand.generated.ts";

export const LeftySLastStand = defineCard(acPrintedCard, {
  effects: [
    {
      type: "preventClashDamage",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
      },
    },
  ],
});
