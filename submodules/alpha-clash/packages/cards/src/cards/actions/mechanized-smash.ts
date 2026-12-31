import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/mechanized-smash.generated.ts";
const target = {
  type: "card",
  cardTypes: ["contender"],
  zones: ["contender"],
  attacking: true,
  chosen: true,
} as const;
export const MechanizedSmash = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target: { ...target, hasAttachedWeapon: true } },
      then: [{ type: "modifyStats", target, attack: 2, defense: 1, duration: "endOfTurn" }],
      otherwise: [{ type: "modifyStats", target, attack: 1, defense: 1, duration: "endOfTurn" }],
    },
  ],
  abilities: [
    {
      kind: "triggered",
      text: "Discover: You may put this card into your hand.",
      trigger: { event: "diminished" },
      effects: [
        {
          type: "optional",
          prompt: "Put Mechanized Smash into your hand?",
          effects: [{ type: "returnToHand", target: { type: "source" } }],
        },
      ],
    },
  ],
});
