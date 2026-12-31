//
// The Last Stand (ac-db1-079) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/the-last-stand.generated.ts";

export const TheLastStand = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "(Alpha Hunter symbol) and (Rogue symbol) Clash cards get +0/+1.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha-hunter", "rogue"],
        },
        attack: 0,
        defense: 1,
      },
    },
    {
      kind: "unparsed",
      text: '(Rogue symbol) Clash cards you control get, "',
    },
    {
      kind: "unparsed",
      text: 'Ready this Clash card after this clash. This effect triggers only once per turn."',
    },
    {
      kind: "unparsed",
      text: "You may only play this card if you control at least one (Alpha Hunter symbol) or (Rogue symbol) Clash card.",
    },
  ],
});
