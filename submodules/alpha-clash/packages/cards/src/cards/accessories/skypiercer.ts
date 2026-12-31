import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/skypiercer.generated.ts";
const attacker = {
  type: "card",
  cardTypes: ["clash"],
  zones: ["clash"],
  attacking: true,
  chosen: true,
} as const;
export const Skypiercer = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target: attacker },
      then: [
        {
          type: "selectCards",
          target: {
            type: "card",
            cardTypes: ["accessory"],
            subtypes: ["contender-weapon"],
            zones: ["accessory"],
            controller: "friendly",
            attached: true,
          },
          min: 1,
          max: 1,
          then: [
            {
              type: "detach",
              target: { type: "selected", zones: ["accessory"] },
              thenIfDetached: [
                { type: "dealDamage", target: attacker, amount: 2, damageType: "non-clash" },
                {
                  type: "stripKeyword",
                  target: attacker,
                  keyword: "flight",
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
