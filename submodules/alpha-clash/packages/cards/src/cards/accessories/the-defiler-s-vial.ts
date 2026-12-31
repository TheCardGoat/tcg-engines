//
// The Defiler's Vial (ac-ac2-037) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/the-defiler-s-vial.generated.ts";

export const TheDefilerSVial = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Put one Toxic Counter on this card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "addCounters",
          target: {
            type: "self",
          },
          counter: "toxic",
          amount: 1,
        },
      ],
    },
  ],
});
