import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/lord-krung-leader-of-the-horde.generated.ts";

export const LordKrungLeaderOfTheHorde = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When a friendly Discarded Clash enters from outside your hand, you may draw a card.",
      healthThreshold: 20,
      trigger: { event: "enterPlay", fromOutsideHand: true },
      observer: { controller: "friendly", cardTypes: ["clash"], affiliations: ["discarded"] },
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "activated",
      text: "Once per turn during your Primary Phase you may engage this Contender to give a friendly Discarded Clash Torment until end of turn.",
      phase: "primary",
      oncePerTurn: true,
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 12 },
      },
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "gainKeyword",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            cardTypes: ["clash"],
            affiliations: ["discarded"],
            chosen: true,
          },
          keyword: "torment",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
