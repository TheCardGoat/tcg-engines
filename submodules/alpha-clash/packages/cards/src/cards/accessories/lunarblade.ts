//
// Lunarblade (ac-ac7-098) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/lunarblade.generated.ts";

export const Lunarblade = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  attachRestriction: {
    text: "Only Eldralore cards.",
    host: { type: "card", zones: ["clash"], cardTypes: ["clash"], planets: ["Eldralore"] },
  },
  abilities: [
    {
      kind: "static",
      text: "Reduce this attach cost by two white after resolving Victory this turn.",
      condition: { type: "not", condition: { type: "noVictoryResolvedThisTurn" } },
      attachCostReduction: { target: { type: "source" }, color: "white", amount: 2 },
    },
    {
      kind: "static",
      text: "The attached card gets three attack. Your Quick Actions cost one white less.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 3, defense: 0 },
      playCostReduction: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["action"],
          subtypes: ["quick"],
        },
        amount: 1,
        color: "white",
      },
    },
  ],
});
