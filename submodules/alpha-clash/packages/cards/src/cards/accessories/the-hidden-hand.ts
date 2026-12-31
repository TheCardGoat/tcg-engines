import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/the-hidden-hand.generated.ts";

export const TheHiddenHand = defineCard(acPrintedCard, {
  keywords: ["exclusive", "safeguard"],
  abilities: [
    {
      kind: "static",
      text: "Conquer: Your Contender gets +1/+0.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clashground"],
          controller: "friendly",
          cardTypes: ["clashground"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      statMod: { target: { type: "contender", controller: "friendly" }, attack: 1 },
    },
    {
      kind: "triggered",
      text: "Draw for the first Clashground to enter under your control each turn.",
      trigger: { event: "enterPlay", firstClashgroundThisTurn: true },
      observer: { cardTypes: ["clashground"], controller: "friendly" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "activated",
      text: "Counter - Attack: Engage to give Superspeed if an opponent controls a Clashground.",
      counter: "attack",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "cardCount",
            target: {
              type: "card",
              zones: ["clashground"],
              controller: "opponent",
              cardTypes: ["clashground"],
            },
            comparison: { operator: "gte", value: 1 },
          },
          then: [
            {
              type: "gainKeyword",
              target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
              keyword: "superspeed",
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});
