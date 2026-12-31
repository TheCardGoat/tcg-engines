//
// Khagan, Voracious Scourge (ac-ac4-043) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/khagan-voracious-scourge.generated.ts";

export const KhaganVoraciousScourge = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Until end of turn, the attach costs of green Contender Weapons you control are reduced by G.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "grantAbility",
          target: { type: "contender", controller: "friendly" },
          duration: "endOfTurn",
          ability: {
            kind: "static",
            text: "Green Contender Weapons you control cost G less to attach this turn.",
            attachCostReduction: {
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["accessory"],
                subtypes: ["contender-weapon"],
                colors: ["green"],
              },
              amount: 1,
              color: "green",
            },
          },
        },
      ],
    },
  ],
});
