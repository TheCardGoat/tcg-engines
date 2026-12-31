import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/augmented-reality.generated.ts";
const player = {
  type: "declared",
  index: 0,
  selector: { type: "player", controller: "any" },
} as const;
const clashCards = {
  type: "playerCards",
  player,
  selector: { type: "card", zones: ["clash"], cardTypes: ["clash"] },
} as const;
export const AugmentedReality = defineCard(acPrintedCard, {
  playCondition: {
    text: "You may only play this card if your Contender is a blue Rogue.",
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["contender"],
        colors: ["blue"],
        affiliations: ["rogue"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  effects: [],
  modes: [
    {
      label: "Give that player's Clash cards +0/+2, then draw two cards",
      effects: [
        { type: "modifyStats", target: clashCards, attack: 0, defense: 2, duration: "endOfTurn" },
        { type: "draw", controller: "friendly", target: player, amount: 2 },
      ],
    },
    {
      label: "Give that player's Clash cards -2/-0, then diminish two cards",
      effects: [
        { type: "modifyStats", target: clashCards, attack: -2, defense: 0, duration: "endOfTurn" },
        { type: "diminish", controller: "friendly", target: player, amount: 2 },
      ],
    },
  ],
});
