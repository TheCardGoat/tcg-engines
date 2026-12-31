//
// Conquest, the Destroyer (ac-ac2-055) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-the-destroyer.generated.ts";

export const ConquestTheDestroyer = defineCard(acPrintedCard, {
  keywords: ["undisputed"],
  abilities: [
    {
      kind: "static",
      text: "If the Portal is closed, this card gets Close Combat.",
      condition: {
        type: "portal",
        open: false,
      },
      grantKeyword: {
        target: {
          type: "self",
        },
        keyword: "close-combat",
      },
    },
    {
      kind: "static",
      text: "If the Portal is open, this card gets Flight.",
      condition: {
        type: "portal",
        open: true,
      },
      grantKeyword: {
        target: {
          type: "self",
        },
        keyword: "flight",
      },
    },
  ],
});
