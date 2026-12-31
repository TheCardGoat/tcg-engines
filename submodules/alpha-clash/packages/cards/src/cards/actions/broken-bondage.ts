import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/broken-bondage.generated.ts";
import type { AcEffect } from "@tcg/alpha-clash-types";
// Compare the selected object's type before a Graft or token leaves the field.
function exchange(cardType: "clash" | "accessory"): AcEffect {
  return {
    type: "effectGroup",
    effects: [
      { type: "sendToOblivion", target: { type: "selected" } },
      {
        type: "conditional",
        condition: { type: "movedCountAtLeast", value: 1 },
        then: [
          {
            type: "playerChoice",
            controller: "opponent",
            target: { type: "player", controller: "opponent", chosen: true },
            effects: [
              {
                type: "selectCards",
                min: 1,
                max: 1,
                target: {
                  type: "card",
                  controller: "friendly",
                  zones: ["clash", "accessory"],
                  cardTypes: [cardType],
                },
                moveRequirement: "sendOblivion",
                then: [{ type: "sendToOblivion", target: { type: "selected" } }],
              },
            ],
          },
        ],
      },
    ],
  };
}
export const BrokenBondage = defineCard(acPrintedCard, {
  effects: [
    {
      type: "selectCards",
      target: {
        type: "card",
        controller: "friendly",
        zones: ["clash", "accessory"],
        cardTypes: ["clash", "accessory"],
      },
      moveRequirement: "sendOblivion",
      min: 1,
      max: 1,
      then: [
        {
          type: "conditional",
          condition: { type: "selectedCardType", cardType: "clash" },
          then: [exchange("clash")],
          otherwise: [exchange("accessory")],
        },
      ],
    },
  ],
});
