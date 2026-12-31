import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/dark-premonition.generated.ts";
const opponent = { type: "player", controller: "opponent", chosen: true } as const;
export const DarkPremonition = defineCard(acPrintedCard, {
  effects: [
    { type: "revealHand", target: opponent },
    {
      type: "selectCards",
      target: {
        type: "playerCards",
        player: opponent,
        selector: { type: "card", zones: ["hand"] },
      },
      min: 2,
      max: 2,
      prompt: "Choose two cards from the revealed hand.",
      then: [
        {
          type: "playerChoice",
          controller: "opponent",
          target: opponent,
          effects: [
            {
              type: "selectCards",
              target: { type: "selected", zones: ["hand"] },
              min: 1,
              max: 1,
              prompt: "Choose one of those cards to discard.",
              then: [{ type: "discardSelected" }],
            },
          ],
        },
      ],
    },
    { type: "foretell", amount: 2 },
    { type: "loseHealth", controller: "friendly", amount: 2 },
  ],
});
