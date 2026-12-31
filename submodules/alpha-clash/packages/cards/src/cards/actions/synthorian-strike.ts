import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/synthorian-strike.generated.ts";

export const SynthorianStrike = defineCard(acPrintedCard, {
  effects: [
    {
      type: "tutor",
      target: {
        type: "card",
        zones: ["oblivion"],
        controller: "friendly",
        cardTypes: ["clash"],
        planets: ["Synthoria"],
        costComparedToX: "eq",
        chosen: true,
      },
      destination: "clash",
      controller: "friendly",
      afterEntering: [
        {
          type: "attachGraft",
          card: { type: "selected" },
          optional: true,
          bonus: { attack: 1, defense: 1 },
        },
      ],
    },
  ],
});
