import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/i-am-victory.generated.ts";

const friendly = {
  type: "declared",
  index: 0,
  selector: { type: "contenderOrClash", controller: "friendly", chosen: true },
} as const;
const engaged = { type: "card", cardTypes: ["clash"], zones: ["clash"], ready: false } as const;

export const IAmVictory = defineCard(acPrintedCard, {
  selfCostReduction: {
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["contender"],
        zones: ["contender"],
        exactNames: ["Conquest, the Indestructible", "Conquest, the Indestructible (Monochrome)"],
      },
      comparison: { operator: "gte", value: 1 },
    },
    pips: { white: 1 },
  },
  effects: [
    { type: "modifyStats", target: friendly, attack: 1, defense: 1, duration: "endOfTurn" },
    {
      type: "grantAbility",
      target: friendly,
      duration: "endOfTurn",
      ability: {
        kind: "triggered",
        text: "Trigger - Victory: You may exhaust target engaged Clash card.",
        trigger: { event: "victory" },
        effects: [
          {
            type: "optional",
            prompt: "Exhaust an engaged Clash card?",
            effects: [
              {
                type: "chooseTarget",
                target: engaged,
                prompt: "Choose an engaged Clash card to exhaust",
                effects: [{ type: "exhaust", target: { ...engaged, chosen: true } }],
              },
            ],
          },
        ],
      },
    },
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [
        {
          type: "engage",
          target: {
            type: "declared",
            index: 1,
            selector: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
          },
        },
      ],
    },
  ],
});
