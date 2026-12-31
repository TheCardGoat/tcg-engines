import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/eclipse-form.generated.ts";

const target = {
  type: "card",
  cardTypes: ["clash"],
  controller: "any",
  zones: ["clash"],
  chosen: true,
} as const;
export const EclipseForm = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is a Shadowlight Contender.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        zones: ["contender"],
        cardTypes: ["contender"],
        exactNames: ["Shadowlight, Dark Absence", "Shadowlight, Bright Beacon"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target },
      then: [
        { type: "modifyStats", target, attack: -3, defense: 0, duration: "endOfClash" },
        { type: "draw", controller: "friendly", amount: 1 },
        {
          type: "optional",
          prompt: "Flip your Contender?",
          effects: [{ type: "flipContender", controller: "friendly" }],
        },
      ],
    },
  ],
});
