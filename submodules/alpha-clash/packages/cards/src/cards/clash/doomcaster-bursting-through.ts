//
// Doomcaster, Bursting Through (ac-ac6-010) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/doomcaster-bursting-through.generated.ts";

export const DoomcasterBurstingThrough = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "While the Portal is closed, this card gets Undisputed.",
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
