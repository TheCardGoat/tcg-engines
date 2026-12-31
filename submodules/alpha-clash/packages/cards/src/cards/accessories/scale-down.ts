//
// Scale Down (ac-ac7-164) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/scale-down.generated.ts";

export const ScaleDown = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "At the start of each opponent's turn, deal one damage to target Clash card they control.",
      trigger: {
        event: "startOfTurn",
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
    {
      kind: "activated",
      text: "Send this card to Oblivion. If you do, deal two damage to target attacking Clash card.",
      counter: "attack",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "self",
          },
        },
        {
          type: "dealDamage",
          target: {
            type: "attacking",
          },
          amount: 2,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
