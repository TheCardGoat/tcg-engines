//
// Ancestral Guan Dao (ac-ac2-067) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/ancestral-guan-dao.generated.ts";

export const AncestralGuanDao = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Attached Clash card gets +1/+0 and Close Combat.",
      statMod: {
        target: {
          type: "self",
        },
        attack: 1,
        defense: 0,
      },
    },
  ],
});
