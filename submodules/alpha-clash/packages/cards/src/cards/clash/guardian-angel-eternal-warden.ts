import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/guardian-angel-eternal-warden.generated.ts";

export const GuardianAngelEternalWarden = defineCard(acPrintedCard, {
  keywords: ["observant"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Obstruct: You may discard a Clashground to draw a card.",
      trigger: { event: "obstructDeclared" },
      condition: { type: "isObstructor" },
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["hand"],
            cardTypes: ["clashground"],
          },
          min: 0,
          max: 1,
          then: [
            { type: "discardSelected" },
            {
              type: "conditional",
              condition: { type: "discardedCountAtLeast", value: 1 },
              then: [{ type: "draw", controller: "friendly", amount: 1 }],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Defeat: Send a Clashground you control to Oblivion to return this card engaged.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "sendToOblivion",
          target: { type: "card", zones: ["clashground"], controller: "friendly" },
        },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "grantAbility",
              target: { type: "self" },
              ability: {
                kind: "triggered",
                text: "On entering Oblivion return this card engaged.",
                trigger: { event: "leavesPlay" },
                effects: [
                  {
                    type: "tutor",
                    target: { type: "source", zones: ["oblivion"] },
                    controller: "friendly",
                    destination: "clash",
                    enterEngaged: true,
                  },
                ],
              },
            },
          ],
        },
      ],
    },
  ],
});
