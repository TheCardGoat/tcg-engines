import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/doomcaster-atlantean-force.generated.ts";

export const DoomcasterAtlanteanForce = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["sentinel"] }],
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "The first Clashground you play each turn puts target engaged enemy on the bottom of its owner's deck.",
      trigger: { event: "cardPlayed", firstClashgroundPlayThisTurn: true },
      observer: { controller: "friendly", cardTypes: ["clashground"] },
      effects: [
        {
          type: "returnToDeckBottom",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
            status: "engaged",
            chosen: true,
          },
        },
      ],
    },
  ],
});
