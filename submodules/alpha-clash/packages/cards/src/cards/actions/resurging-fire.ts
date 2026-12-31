import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/resurging-fire.generated.ts";
export const ResurgingFire = defineCard(acPrintedCard, {
  effects: [
    {
      type: "discard",
      controller: "friendly",
      target: { type: "player", controller: "opponent", chosen: true },
      amount: 1,
    },
    {
      type: "selectCards",
      targeted: true,
      target: { type: "card", controller: "opponent", zones: ["oblivion"] },
      min: 0,
      max: 1,
      then: [
        {
          type: "grantPlayFromOblivion",
          target: { type: "selected", zones: ["oblivion"] },
          anyColor: true,
          banishOnLeave: true,
        },
      ],
    },
  ],
});
