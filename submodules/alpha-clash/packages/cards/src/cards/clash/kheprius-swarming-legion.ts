//
// Kheprius, Swarming Legion (ac-ac6-117) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kheprius-swarming-legion.generated.ts";

export const KhepriusSwarmingLegion = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Discard a card. If you do, this card gets Breakthrough until end of turn.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "discard",
          controller: "friendly",
          amount: 1,
        },
        {
          type: "gainKeyword",
          target: {
            type: "self",
          },
          keyword: "breakthrough",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
