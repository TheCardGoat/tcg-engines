//
// Khagan, Armored Assailant (ac-ac4-039) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/khagan-armored-assailant.generated.ts";

export const KhaganArmoredAssailant = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "The first Contender Weapon you play each turn costs G less to play.",
      condition: {
        type: "playedSubtypeThisTurn",
        controller: "friendly",
        subtype: "contender-weapon",
        comparison: { operator: "eq", value: 0 },
      },
      playCostReduction: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["accessory"],
          subtypes: ["contender-weapon"],
        },
        amount: 1,
        color: "green",
      },
    },
  ],
});
