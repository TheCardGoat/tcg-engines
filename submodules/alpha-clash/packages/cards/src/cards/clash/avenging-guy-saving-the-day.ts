import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avenging-guy-saving-the-day.generated.ts";

export const AvengingGuySavingTheDay = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "While controlling a Clashground, give opposing obstructors -2 attack this clash.",
      trigger: { event: "obstructDeclared" },
      condition: {
        type: "allOf",
        conditions: [
          { type: "isAttacker" },
          {
            type: "cardCount",
            target: {
              type: "card",
              zones: ["clashground"],
              controller: "friendly",
              cardTypes: ["clashground"],
            },
            comparison: { operator: "gte", value: 1 },
          },
        ],
      },
      effects: [
        {
          type: "modifyStats",
          target: { type: "obstructors", controller: "opponent", cardTypes: ["clash"] },
          attack: -2,
          duration: "endOfClash",
        },
      ],
    },
    {
      kind: "static",
      text: "Arrow and Roll Accessories and Actions cost G less.",
      playCostReduction: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["accessory", "action"],
          names: ["Arrow", "Roll"],
        },
        amount: 1,
        color: "green",
      },
    },
  ],
});
