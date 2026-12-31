import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/machina-savage-striker.generated.ts";

export const MachinaSavageStriker = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      phase: "primary",
      text: "Send a non-token, non-Trap Accessory and engage this Contender to deal two damage and draw.",
      oncePerTurn: true,
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 25 },
      },
      sendCost: {
        amount: 1,
        target: {
          type: "card",
          cardTypes: ["accessory"],
          zones: ["accessory", "clash"],
          controller: "friendly",
          excludeSubtypes: ["trap"],
          nonToken: true,
        },
      },
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "dealDamage",
          amount: 2,
          damageType: "non-clash",
          target: { type: "contenderOrClash", chosen: true },
        },
        { type: "draw", controller: "friendly", amount: 1 },
      ],
    },
    {
      kind: "triggered",
      text: "An Accessory sent to Oblivion gives a friendly Clash +1/+1 for the turn.",
      trigger: { event: "sentToOblivion" },
      healthThreshold: 15,
      observer: { controller: "friendly", cardTypes: ["accessory"] },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "friendly",
            chosen: true,
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
