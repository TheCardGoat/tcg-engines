//
// Siberia (ac-st2-007) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/siberia.generated.ts";

export const Siberia = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Clash cards lose Superspeed and can't get Superspeed.",
      stripKeyword: {
        target: { type: "card", controller: "any", cardTypes: ["clash"] },
        keyword: "superspeed",
      },
    },
    {
      kind: "static",
      text: "Attach costs of red Weapons are reduced by R.",
      attachCostReduction: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["accessory"],
          subtypes: ["weapon"],
          colors: ["red"],
        },
        amount: 1,
        color: "red",
      },
    },
    {
      kind: "static",
      text: "Attach costs of black Weapons are reduced by B.",
      attachCostReduction: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["accessory"],
          subtypes: ["weapon"],
          colors: ["black"],
        },
        amount: 1,
        color: "black",
      },
    },
  ],
});
