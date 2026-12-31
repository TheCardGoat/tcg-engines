//
// Kilimanjaro, Harnessing Power (ac-ac2-013) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kilimanjaro-harnessing-power.generated.ts";

export const KilimanjaroHarnessingPower = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever you discard a card, this card gets +1/+1 until end of turn.",
      trigger: {
        event: "cardDiscarded",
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
