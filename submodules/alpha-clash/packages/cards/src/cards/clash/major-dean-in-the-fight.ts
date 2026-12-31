//
// Major Dean, in the Fight (ac-ac4-014) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/major-dean-in-the-fight.generated.ts";

export const MajorDeanInTheFight = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "If the Portal is closed, this card gets Undisputed.",
      condition: {
        type: "portal",
        open: false,
      },
      grantKeyword: {
        target: {
          type: "self",
        },
        keyword: "undisputed",
      },
    },
  ],
});
