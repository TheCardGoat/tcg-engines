//
// Moxie, Armored Soldier (ac-ac4-127) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/moxie-armored-soldier.generated.ts";

export const MoxieArmoredSoldier = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "You may deal one damage to target Clash card you control.",
      trigger: {
        event: "attackDeclared",
      },
      optional: true,
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            chosen: true,
          },
          amount: 1,
          damageType: "non-clash",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Defeat: You may send one Weapon you control to Oblivion. If you do, deal two damage to target Clash card you don't control.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "optional",
          prompt: "Send one Weapon you control to Oblivion?",
          effects: [
            {
              type: "chooseTarget",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["accessory"],
                subtypes: ["weapon"],
                zones: ["accessory", "clash"],
              },
              prompt: "Send one Weapon you control to Oblivion",
              effects: [
                {
                  type: "sendToOblivion",
                  target: {
                    type: "card",
                    controller: "friendly",
                    cardTypes: ["accessory"],
                    subtypes: ["weapon"],
                    zones: ["accessory", "clash"],
                    chosen: true,
                  },
                },
                {
                  type: "chooseTarget",
                  target: {
                    type: "card",
                    controller: "opponent",
                    cardTypes: ["clash"],
                    zones: ["clash"],
                  },
                  prompt: "Deal two damage to target Clash card you don't control",
                  effects: [
                    {
                      type: "dealDamage",
                      target: {
                        type: "card",
                        controller: "opponent",
                        cardTypes: ["clash"],
                        zones: ["clash"],
                        chosen: true,
                      },
                      amount: 2,
                      damageType: "non-clash",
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
