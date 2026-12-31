import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avenging-guy-trusting-instincts.generated.ts";

export const AvengingGuyTrustingInstincts = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "With an opposing Clashground Distract a ready Clash card on attack.",
      trigger: { event: "attackDeclared" },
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
      effects: [
        {
          type: "distract",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            status: "ready",
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "triggered",
      text: "On damaging a Contender draw a card then put one card from hand on the deck.",
      trigger: { event: "dealtDamageToContender" },
      effects: [
        { type: "draw", controller: "friendly", amount: 1 },
        {
          type: "selectCards",
          target: { type: "card", zones: ["hand"], controller: "friendly" },
          min: 1,
          max: 1,
          then: [{ type: "returnToDeckTop", target: { type: "selected", zones: ["hand"] } }],
        },
      ],
    },
  ],
});
