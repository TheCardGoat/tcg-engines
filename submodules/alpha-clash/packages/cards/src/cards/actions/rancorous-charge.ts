import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/rancorous-charge.generated.ts";

const attacker = {
  type: "card",
  cardTypes: ["contender"],
  zones: ["contender"],
  attacking: true,
  chosen: true,
} as const;
const weapon = {
  type: "card",
  cardTypes: ["accessory"],
  subtypes: ["weapon", "contender-weapon"],
  zones: ["accessory", "clash"],
} as const;

export const RancorousCharge = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target: attacker },
      then: [
        { type: "modifyStats", target: attacker, attack: 2, defense: 2, duration: "endOfTurn" },
        {
          type: "grantAbility",
          target: attacker,
          duration: "endOfTurn",
          ability: {
            kind: "triggered",
            text: "Trigger - Victory: If you control less Clash cards than the defending opponent, you may send target Weapon to Oblivion.",
            trigger: { event: "victory" },
            effects: [
              {
                type: "conditional",
                condition: {
                  type: "compareClashCardCounts",
                  controller: "friendly",
                  comparedTo: "opponent",
                  operator: "lt",
                },
                then: [
                  {
                    type: "optional",
                    prompt: "Send a Weapon to Oblivion?",
                    effects: [
                      {
                        type: "chooseTarget",
                        target: weapon,
                        prompt: "Choose a Weapon to send to Oblivion",
                        effects: [{ type: "sendToOblivion", target: { ...weapon, chosen: true } }],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        },
      ],
    },
    { type: "draw", controller: "friendly", amount: 1 },
  ],
});
