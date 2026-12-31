import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/webber-the-opportunist.generated.ts";

export const WebberTheOpportunist = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "dealtDamageToContender" },
      text: "May put a cheap Accessory from Oblivion into play.",
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            zones: ["oblivion"],
            controller: "friendly",
            cardTypes: ["accessory"],
            costAtMost: 1,
          },
          min: 0,
          max: 1,
          then: [
            {
              type: "tutor",
              target: { type: "selected", zones: ["oblivion"] },
              controller: "friendly",
              destination: "accessoryZone",
              amount: 1,
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Get +1/+1 if a friendly Weapon is attached to an opposing Clash.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash"],
          cardTypes: ["accessory"],
          subtypes: ["weapon"],
          attachedTo: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
          },
        },
        comparison: { operator: "gte", value: 1 },
      },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
    },
  ],
});
