import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/the-absence-taking-over.generated.ts";

export const TheAbsenceTakingOver = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Engage: Target opposing Clash card must attack next turn if able.",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "mustAttackNextTurn",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "triggered",
      text: "Void: Engage target Clash card with a resource cost of two or less.",
      trigger: { event: "banished" },
      effects: [
        {
          type: "engage",
          target: {
            type: "card",
            zones: ["clash"],
            cardTypes: ["clash"],
            costAtMost: 2,
            chosen: true,
          },
        },
      ],
    },
  ],
});
