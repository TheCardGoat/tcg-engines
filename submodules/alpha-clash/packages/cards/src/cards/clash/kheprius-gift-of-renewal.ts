//
// Kheprius, Gift of Renewal (ac-ac7-117) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kheprius-gift-of-renewal.generated.ts";

export const KhepriusGiftOfRenewal = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Target (Alpha symbol) Clash card gets +1/+1 until end of turn.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            affiliations: ["alpha"],
            chosen: true,
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
