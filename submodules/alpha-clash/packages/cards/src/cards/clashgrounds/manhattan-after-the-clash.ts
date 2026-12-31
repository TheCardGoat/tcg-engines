//
// Manhattan, After the Clash (ac-tp1-001) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/manhattan-after-the-clash.generated.ts";

export const ManhattanAfterTheClash = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Send this Clashground to Oblivion. If you do, target Weapon you control gets Safeguard until end of turn.",
      counter: "play",
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "self",
          },
        },
        {
          type: "gainKeyword",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            chosen: true,
          },
          keyword: "safeguard",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
