import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/earthly-barricade.generated.ts";

export const EarthlyBarricade = defineCard(acPrintedCard, {
  effects: [
    {
      type: "preventNextDamage",
      target: {
        type: "card",
        cardTypes: ["clash"],
        controller: "friendly",
        zones: ["clash"],
        chosen: true,
      },
      amount: 2,
      damageType: "clash",
      duration: "endOfTurn",
    },
    { type: "gainHealth", controller: "friendly", amount: 2 },
  ],
});
