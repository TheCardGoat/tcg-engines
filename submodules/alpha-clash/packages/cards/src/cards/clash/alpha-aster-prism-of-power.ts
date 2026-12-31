//
// Alpha Aster, Prism of Power (ac-ac7-112) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/alpha-aster-prism-of-power.generated.ts";

export const AlphaAsterPrismOfPower = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "This card costs one less resource of each color among Clash cards you control.",
    },
    {
      kind: "unparsed",
      text: "Awe-Factor 2",
    },
    {
      kind: "unparsed",
      text: "This gets +1/+1 for each different color among Clash cards in play.",
    },
    {
      kind: "unparsed",
      text: "This card cannot be obstructed by cards that have less attack power.",
    },
  ],
});
