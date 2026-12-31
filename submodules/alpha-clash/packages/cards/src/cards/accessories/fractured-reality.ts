import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/fractured-reality.generated.ts";

export const FracturedReality = defineCard(acPrintedCard, {
  effects: [
    {
      type: "bindTarget",
      binding: "fractured-clash",
      target: {
        type: "declared",
        index: 0,
        selector: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          zones: ["oblivion"],
          affiliations: ["discarded"],
          costAtMost: 4,
        },
      },
    },
    {
      type: "tutor",
      controller: "friendly",
      target: { type: "bound", binding: "fractured-clash" },
      destination: "clash",
    },
    {
      type: "conditional",
      condition: { type: "boundCardInZone", binding: "fractured-clash", zone: "clash" },
      then: [
        {
          type: "grantAbility",
          target: { type: "bound", binding: "fractured-clash" },
          duration: "endOfTurn",
          ability: {
            kind: "triggered",
            text: "Trigger - Obstruct: Draw one card for each Clash card that entered play under your control this turn.",
            trigger: { event: "obstructDeclared" },
            condition: { type: "isObstructor" },
            effects: [
              {
                type: "draw",
                controller: "friendly",
                amount: { type: "clashEnteredThisTurn", controller: "friendly" },
              },
            ],
          },
        },
      ],
    },
  ],
});
