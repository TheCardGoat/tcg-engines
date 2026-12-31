//
// Weapons System (ac-ac4-142) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/weapons-system.generated.ts";

export const WeaponsSystem = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Choose one — Deal one damage to target Clash card. - Draw one card.",
      cost: {
        kind: "engage",
        target: {
          type: "self",
        },
      },
      oncePerTurn: true,
      effects: [
        {
          type: "chooseOne",
          prompt: "Weapons System",
          options: [
            {
              label: "Deal one damage to target Clash card",
              effects: [
                {
                  type: "dealDamage",
                  target: {
                    type: "card",
                    controller: "any",
                    cardTypes: ["clash"],
                    chosen: true,
                  },
                  amount: 1,
                  damageType: "non-clash",
                },
              ],
            },
            {
              label: "Draw one card",
              effects: [
                {
                  type: "draw",
                  controller: "friendly",
                  amount: 1,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
