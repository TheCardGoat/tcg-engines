//
// Kilimanjaro, Lava Wielder (ac-ac4-010) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kilimanjaro-lava-wielder.generated.ts";

export const KilimanjaroLavaWielder = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Target Clash card gets +1/-1 until end of turn.",
      cost: {
        kind: "resources",
        cost: {
          total: 1,
          pips: {
            black: 1,
          },
        },
      },
      oncePerTurn: true,
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            chosen: true,
          },
          attack: 1,
          defense: -1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
