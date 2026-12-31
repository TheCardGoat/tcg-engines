//
// Totem of the Warchief (ac-ac3-024) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/totem-of-the-warchief.generated.ts";

export const TotemOfTheWarchief = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Attached Clash card gets Undisputed.",
      grantKeyword: {
        target: {
          type: "self",
        },
        keyword: "undisputed",
      },
    },
  ],
});
