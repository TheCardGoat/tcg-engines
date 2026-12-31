//
// Magnate, Unwavering might (ac-ac1-034) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-unwavering-might.generated.ts";

export const MagnateUnwaveringMight = defineCard(acPrintedCard, {
  selfCostReduction: {
    optional: true,
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        nameIncludes: "Magnate",
      },
      comparison: {
        operator: "gte",
        value: 4,
      },
    },
    amount: "all",
  },
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may draw one card.",
      trigger: {
        event: "enterPlay",
      },
      optional: true,
      effects: [
        {
          type: "draw",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
    {
      kind: "static",
      text: "You may only play one [Magnate, Unwavering Might] per turn.",
      playLimit: { controller: "friendly", amount: 1, names: ["Magnate, Unwavering might"] },
    },
  ],
});
