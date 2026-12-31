//
// Genesis, Fueled for Battle (ac-ac4-095) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/genesis-fueled-for-battle.generated.ts";

export const GenesisFueledForBattle = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Once per turn, during your Primary Phase, you may pay UU. If you do, engage a resource you don't control. Then this card gets +0/+1 until the start of your next turn.",
      cost: { kind: "resources", cost: { total: 2, pips: { blue: 2 } } },
      oncePerTurn: true,
      effects: [
        {
          type: "optional",
          prompt: "Engage a resource you don't control?",
          effects: [
            {
              type: "engage",
              target: {
                type: "card",
                controller: "opponent",
                zones: ["resource"],
                chosen: true,
              },
            },
            {
              type: "modifyStats",
              target: { type: "self" },
              attack: 0,
              defense: 1,
              duration: "startOfGrantedNextTurn",
            },
          ],
        },
      ],
    },
  ],
});
