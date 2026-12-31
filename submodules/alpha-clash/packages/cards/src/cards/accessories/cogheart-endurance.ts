import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/cogheart-endurance.generated.ts";

const armed = {
  type: "card",
  zones: ["contender", "clash", "accessory", "clashground"],
  hasAttachedWeapon: true,
} as const;

export const CogheartEndurance = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: {
        type: "cardCount",
        target: { ...armed, attacking: true },
        comparison: { operator: "gte", value: 1 },
      },
      then: [
        {
          type: "modifyStats",
          target: { type: "contender", controller: "friendly" },
          attack: 0,
          defense: 2,
          duration: "endOfClash",
        },
      ],
    },
  ],
  abilities: [
    {
      kind: "triggered",
      text: "Discover: Target card with a Weapon attached gets +1/+0 until the end of the next clash this turn.",
      trigger: { event: "diminished" },
      effects: [
        {
          type: "chooseTarget",
          target: armed,
          prompt: "Choose a card with an attached Weapon",
          effects: [
            {
              type: "modifyStats",
              target: { ...armed, chosen: true },
              attack: 1,
              defense: 0,
              duration: "endOfNextClashThisTurn",
            },
          ],
        },
      ],
    },
  ],
});
