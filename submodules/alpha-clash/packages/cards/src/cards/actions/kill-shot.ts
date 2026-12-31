import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/kill-shot.generated.ts";

export const KillShot = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is red.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["contender"],
        zones: ["contender"],
        colors: ["red"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "dealDamage",
      target: {
        type: "card",
        controller: "opponent",
        cardTypes: ["clash"],
        zones: ["clash"],
        attackingOrObstructing: true,
        chosen: true,
      },
      amount: {
        type: "count",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["accessory"],
          subtypes: ["weapon"],
          zones: ["accessory", "clash"],
        },
      },
      damageType: "non-clash",
      thenIfDefeated: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
