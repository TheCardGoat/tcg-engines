//
// Gearwin, Scrap for Strength (ac-ac7-152) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/gearwin-scrap-for-strength.generated.ts";

export const GearwinScrapForStrength = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text:
        "Trigger - Defeat: Diminish one card, then choose one - Deal one " +
        "damage to target Clash card, or Target Contender gains one health.",
      trigger: {
        event: "defeated",
      },
      effects: [
        { type: "diminish", controller: "friendly", amount: 1 },
        {
          type: "chooseOne",
          options: [
            {
              label: "Deal one damage to target Clash card",
              effects: [
                {
                  type: "chooseTarget",
                  target: {
                    type: "card",
                    controller: "any",
                    cardTypes: ["clash"],
                    zones: ["clash"],
                  },
                  prompt: "Deal one damage to target Clash card",
                  effects: [
                    {
                      type: "dealDamage",
                      target: {
                        type: "card",
                        controller: "any",
                        cardTypes: ["clash"],
                        zones: ["clash"],
                        chosen: true,
                      },
                      amount: 1,
                      damageType: "non-clash",
                    },
                  ],
                },
              ],
            },
            {
              label: "Target Contender gains one health",
              effects: [
                {
                  type: "chooseTarget",
                  target: { type: "contender", controller: "any" },
                  prompt: "Target Contender gains one health",
                  effects: [
                    {
                      type: "gainHealth",
                      controller: "friendly",
                      target: {
                        type: "contender",
                        controller: "any",
                        chosen: true,
                      },
                      amount: 1,
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
