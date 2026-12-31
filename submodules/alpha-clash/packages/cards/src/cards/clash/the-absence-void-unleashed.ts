import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/the-absence-void-unleashed.generated.ts";

export const TheAbsenceVoidUnleashed = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Cannot attack Contenders unless you control an Accessory.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clash", "accessory"],
          cardTypes: ["accessory"],
          controller: "friendly",
        },
        comparison: { operator: "eq", value: 0 },
      },
      attackRestriction: { target: { type: "self" }, onlyCardTypes: ["clash"] },
    },
    {
      kind: "triggered",
      text: "Void (B): You may send target Accessory to Oblivion.",
      trigger: { event: "banished" },
      voidCost: { total: 1, pips: { black: 1 } },
      optional: true,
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
});
