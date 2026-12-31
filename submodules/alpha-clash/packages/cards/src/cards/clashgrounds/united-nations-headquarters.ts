//
// United Nations Headquarters (ac-ac1-002) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/united-nations-headquarters.generated.ts";

export const UnitedNationsHeadquarters = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "(Alpha Hunter symbol) Clash cards get +2/+0 and Interception.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha-hunter"],
        },
        attack: 2,
        defense: 0,
      },
      grantKeyword: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha-hunter"],
        },
        keyword: "interception",
      },
    },
    {
      kind: "static",
      text: "Attach costs of Weapons you control are reduced by B.",
      attachCostReduction: {
        target: { type: "card", controller: "friendly", subtypes: ["weapon"] },
        amount: 1,
        color: "black",
      },
    },
  ],
});
