//
// Veil of Convergence (ac-ac2-063) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/veil-of-convergence.generated.ts";

export const VeilOfConvergence = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Players may only play one Clash card during their turn.",
      playLimit: {
        amount: 1,
        cardTypes: ["clash"],
      },
    },
  ],
});
