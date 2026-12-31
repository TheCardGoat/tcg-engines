//
// Claire's Apartment (ac-ac3-058) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/claire-s-apartment.generated.ts";

export const ClaireSApartment = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever your Contender gains health, target Clash card you control gets +1/+0 until end of turn.",
      trigger: { event: "contenderGainedHealth" },
      observer: { controller: "friendly", cardTypes: ["contender"] },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"] },
          prompt: "Target Clash card you control gets +1/+0 until end of turn",
          effects: [
            {
              type: "modifyStats",
              target: { type: "card", controller: "friendly", cardTypes: ["clash"], chosen: true },
              attack: 1,
              defense: 0,
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});
