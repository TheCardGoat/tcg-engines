//
// Cybernetic Armaments (ac-ac3-104) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/cybernetic-armaments.generated.ts";

export const CyberneticArmaments = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Attached Clash card gets +2/+0 and Interception.",
      statMod: {
        target: {
          type: "self",
        },
        attack: 2,
        defense: 0,
      },
    },
  ],
});
