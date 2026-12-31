import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/berating.generated.ts";
export const Berating = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is red.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        cardTypes: ["contender"],
        zones: ["contender"],
        controller: "friendly",
        colors: ["red"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "grantAbility",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        controller: "friendly",
        chosen: true,
      },
      duration: "endOfTurn",
      ability: {
        kind: "triggered",
        text: "Trigger - Defeat: Deal three damage to target attacking or defending Clash card.",
        trigger: { event: "defeated" },
        effects: [
          {
            type: "chooseTarget",
            target: {
              type: "card",
              cardTypes: ["clash"],
              zones: ["clash"],
              attackingOrDefending: true,
            },
            effects: [
              {
                type: "dealDamage",
                damageType: "non-clash",
                amount: 3,
                target: {
                  type: "card",
                  cardTypes: ["clash"],
                  zones: ["clash"],
                  attackingOrDefending: true,
                  chosen: true,
                },
              },
            ],
          },
        ],
      },
    },
  ],
});
