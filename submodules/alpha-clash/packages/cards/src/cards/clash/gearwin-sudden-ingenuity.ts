//
// Gearwin, Sudden Ingenuity (ac-ac7-153) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/gearwin-sudden-ingenuity.generated.ts";

export const GearwinSuddenIngenuity = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When you Discover, this gets +1/+1 until end of turn.",
      trigger: {
        event: "discoverResolved",
      },
      observer: {
        controller: "friendly",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "self",
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
