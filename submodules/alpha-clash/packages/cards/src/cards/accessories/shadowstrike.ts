import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/shadowstrike.generated.ts";
export const Shadowstrike = defineCard(acPrintedCard, {
  sacrificeCostReduction: {
    max: 2,
    color: "black",
    perCard: 2,
    condition: { type: "portal", open: true },
  },
  effects: [
    {
      type: "effectGroup",
      effects: [
        { type: "bindTarget", binding: "victim" },
        {
          type: "conditional",
          condition: { type: "targetIsAttacking" },
          then: [
            {
              type: "sendToOblivion",
              target: {
                type: "card",
                controller: "any",
                zones: ["clash"],
                cardTypes: ["clash"],
                chosen: true,
              },
            },
            {
              type: "gainHealth",
              controller: "friendly",
              amount: { type: "boundProperty", binding: "victim", property: "initialAttack" },
            },
          ],
          otherwise: [
            {
              type: "sendToOblivion",
              target: {
                type: "card",
                controller: "any",
                zones: ["clash"],
                cardTypes: ["clash"],
                chosen: true,
              },
            },
          ],
        },
      ],
    },
  ],
});
