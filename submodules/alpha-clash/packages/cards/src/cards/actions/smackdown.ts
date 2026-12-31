import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/smackdown.generated.ts";

export const Smackdown = defineCard(acPrintedCard, {
  effects: [],
  additionalModeIf: {
    type: "cardCount",
    target: {
      type: "card",
      zones: ["clashground"],
      controller: "friendly",
      cardTypes: ["clashground"],
    },
    comparison: { operator: "gte", value: 1 },
  },
  modes: [
    {
      label: "Put an engaged opposing Clash card on the bottom",
      effects: [
        {
          type: "returnToDeckBottom",
          target: {
            type: "declared",
            index: 0,
            selector: {
              type: "card",
              zones: ["clash"],
              cardTypes: ["clash"],
              controller: "opponent",
              status: "engaged",
            },
          },
        },
      ],
    },
    {
      label: "Deal two unpreventable damage",
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "declared",
            index: 0,
            selector: { type: "card", zones: ["clash"], cardTypes: ["clash"] },
          },
          amount: 2,
          damageType: "non-clash",
          unpreventable: true,
          remainsUntilNextClashEnds: true,
        },
      ],
    },
    {
      label: "Draw after the next non-clash damage defeat",
      effects: [
        {
          type: "watchNextNonClashDefeat",
          effects: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});
