//
// San Francisco (ac-ac1-073) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/san-francisco.generated.ts";

export const SanFrancisco = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "(Alpha symbol) Clash cards get +2/+2.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha"],
        },
        attack: 2,
        defense: 2,
      },
    },
    {
      kind: "static",
      text: "(Alpha symbol) and (Rogue symbol) Clash cards get Interception.",
      grantKeyword: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha", "rogue"],
        },
        keyword: "interception",
      },
    },
  ],
});
