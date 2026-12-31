//
// Hidden Pathway (ac-ac2-051) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/hidden-pathway.generated.ts";

export const HiddenPathway = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "At the start of your turn, if the Portal is open, you may send this card to your Oblivion. If you do, search your deck for a Clashground and put the revealed card on top of your deck.",
      trigger: { event: "startOfTurn" },
      condition: { type: "portal", open: true },
      optional: true,
      effects: [
        { type: "sendToOblivion", target: { type: "self" } },
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clashground"],
            zones: ["deck"],
          },
          destination: "topOfDeck",
          amount: 1,
        },
      ],
    },
  ],
});
