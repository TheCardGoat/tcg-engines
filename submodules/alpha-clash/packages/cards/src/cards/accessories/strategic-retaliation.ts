import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/strategic-retaliation.generated.ts";

export const StrategicRetaliation = defineCard(acPrintedCard, {
  effects: [],
  counterEffects: {
    "counter-attack": [
      {
        type: "conditional",
        condition: { type: "portal", open: true },
        then: [
          {
            type: "tutor",
            controller: "friendly",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["oblivion"],
              cardTypes: ["clash"],
              affiliations: ["alpha-hunter"],
              costAtMost: 2,
              chosen: true,
            },
            destination: "clash",
            enterEngaged: true,
          },
        ],
      },
    ],
    "counter-play": [
      {
        type: "conditional",
        condition: { type: "portal", open: false },
        then: [
          {
            type: "preventSendingToOblivion",
            target: {
              type: "card",
              zones: ["clash"],
              cardTypes: ["clash"],
              affiliations: ["alpha-hunter"],
              hasAttachedWeapon: true,
              chosen: true,
            },
            duration: "endOfTurn",
          },
        ],
      },
    ],
  },
});
