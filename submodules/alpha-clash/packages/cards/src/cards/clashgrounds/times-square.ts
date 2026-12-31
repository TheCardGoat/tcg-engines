//
// Times Square (ac-ac3-032) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/times-square.generated.ts";

export const TimesSquare = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "[Magnate] cards get +1/+0.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash", "contender"],
          nameIncludes: "Magnate",
        },
        attack: 1,
      },
    },
    {
      kind: "static",
      text: "(Alpha symbol) Clash cards get Breakthrough.",
      grantKeyword: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha"],
        },
        keyword: "breakthrough",
      },
    },
  ],
});
