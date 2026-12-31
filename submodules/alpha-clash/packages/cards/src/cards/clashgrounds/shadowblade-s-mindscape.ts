//
// Shadowblade's Mindscape (ac-ac6-106) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/shadowblade-s-mindscape.generated.ts";

export const ShadowbladeSMindscape = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "[Mecha Drailia] cards can't be obstructed by Clash cards with an initial resource cost of two or less.",
    },
    {
      kind: "unparsed",
      text: "You may draw a card.",
    },
  ],
});
