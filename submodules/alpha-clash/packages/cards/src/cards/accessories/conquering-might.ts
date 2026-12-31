//
// Conquering Might (ac-ac6-162) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/conquering-might.generated.ts";

export const ConqueringMight = defineCard(acPrintedCard, {
  conditionalAttachCost: {
    reduction: {
      color: "red",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clashground"],
        zones: ["clashground"],
        limit: 1,
      },
    },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached card gets +2/+2.",
      statMod: {
        target: {
          type: "self",
        },
        attack: 2,
        defense: 2,
      },
    },
  ],
});
