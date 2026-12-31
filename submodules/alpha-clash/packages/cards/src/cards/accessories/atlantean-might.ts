//
// Atlantean Might (ac-ac6-025) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/atlantean-might.generated.ts";

export const AtlanteanMight = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "unparsed",
      text: "At the end of each turn, if the Portal is closed, deal one damage to each Clash card. If four or more damage was dealt this way, deal three damage to target Clash card.",
    },
  ],
});
