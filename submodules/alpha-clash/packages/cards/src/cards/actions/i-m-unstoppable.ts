import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/i-m-unstoppable.generated.ts";
export const IMUnstoppable = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: {
        type: "targetIsLegal",
        target: {
          type: "card",
          cardTypes: ["contender", "clash"],
          controller: "friendly",
          zones: ["contender", "clash"],
          nameIncludes: "Magnate",
          chosen: true,
        },
      },
      then: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            cardTypes: ["contender", "clash"],
            controller: "friendly",
            zones: ["contender", "clash"],
            nameIncludes: "Magnate",
            chosen: true,
          },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
        {
          type: "grantAbility",
          target: {
            type: "card",
            cardTypes: ["contender", "clash"],
            controller: "friendly",
            zones: ["contender", "clash"],
            nameIncludes: "Magnate",
            chosen: true,
          },
          duration: "endOfTurn",
          ability: {
            kind: "static",
            text: "This card can't be obstructed this turn.",
            obstructionGuard: { target: { type: "source" } },
          },
        },
        {
          type: "optional",
          prompt: "Draw one card?",
          effects: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});
