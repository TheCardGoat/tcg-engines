import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/shattering-blow.generated.ts";
export const ShatteringBlow = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is green.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        cardTypes: ["contender"],
        zones: ["contender"],
        controller: "friendly",
        colors: ["green"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "modifyStats",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      attack: 2,
      defense: 2,
      duration: "endOfTurn",
    },
    {
      type: "grantAbility",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      duration: "endOfTurn",
      ability: {
        kind: "triggered",
        text: "Trigger - Victory: Send target Accessory to Oblivion.",
        trigger: { event: "victory" },
        effects: [
          {
            type: "chooseTarget",
            target: { type: "card", cardTypes: ["accessory"], zones: ["accessory", "clash"] },
            effects: [
              {
                type: "sendToOblivion",
                target: {
                  type: "card",
                  cardTypes: ["accessory"],
                  zones: ["accessory", "clash"],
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
