//
// Antarctica (ac-ac1-097) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/antarctica.generated.ts";

export const Antarctica = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Deal one damage to all (Alpha symbol) Clash cards.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            affiliations: ["alpha"],
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
    {
      kind: "triggered",
      text: "At the start of each player's Primary Phase, deal one damage to all (Alpha symbol) Clash cards.",
      trigger: {
        event: "startOfTurn",
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            affiliations: ["alpha"],
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
