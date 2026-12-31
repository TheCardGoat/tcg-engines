//
// A-10 "Warthog" (ac-ac2-p01) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/a-10-warthog.generated.ts";

export const A10Warthog = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: (Alpha Hunter symbol) Clash cards you control get +1/+1 until end of turn.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            affiliations: ["alpha-hunter"],
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "static",
      text: "(Alpha symbol) Clash cards lose Flight and can't get Flight.",
      stripKeyword: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["alpha"],
        },
        keyword: "flight",
      },
    },
    {
      kind: "activated",
      text: "Once per turn, during your Primary Phase, you may engage this card. If you do, deal one damage to target Clash card. If that card is an (Alpha symbol) Clash card, deal two damage instead.",
      oncePerTurn: true,
      cost: {
        kind: "engage",
        target: { type: "self" },
      },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "chosenTargetHasAffiliation",
            affiliations: ["alpha"],
          },
          then: [
            {
              type: "dealDamage",
              target: {
                type: "card",
                cardTypes: ["clash"],
                controller: "any",
                chosen: true,
              },
              amount: 2,
              damageType: "non-clash",
            },
          ],
          otherwise: [
            {
              type: "dealDamage",
              target: {
                type: "card",
                cardTypes: ["clash"],
                controller: "any",
                chosen: true,
              },
              amount: 1,
              damageType: "non-clash",
            },
          ],
        },
      ],
    },
  ],
});
