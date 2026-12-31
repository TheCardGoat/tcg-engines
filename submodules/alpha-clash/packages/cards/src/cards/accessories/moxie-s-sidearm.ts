//
// Moxie's Sidearm (ac-ac1-015) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/moxie-s-sidearm.generated.ts";

export const MoxieSSidearm = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Attached Clash card gets +1/+1.",
      statMod: {
        target: {
          type: "self",
        },
        attack: 1,
        defense: 1,
      },
    },
  ],
});
