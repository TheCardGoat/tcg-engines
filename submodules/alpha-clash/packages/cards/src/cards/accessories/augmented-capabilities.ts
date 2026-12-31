import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/augmented-capabilities.generated.ts";
export const AugmentedCapabilities = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  attachRestriction: {
    text: "Attach only to Shadowblade.",
    host: { type: "card", cardTypes: ["contender"], nameIncludes: "Shadowblade" },
  },
  conditionalAttachCost: {
    pips: { blue: 4 },
    reduction: {
      color: "blue",
      counter: "bounty",
      target: { type: "card", controller: "opponent", zones: ["clash"], cardTypes: ["clash"] },
    },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached card gets +1/+0.",
      statMod: { target: { type: "self" }, attack: 1, defense: 0 },
    },
    {
      kind: "triggered",
      text: "Trigger - Attack: Banish target opposing Clash card with a Bounty Counter. If you do, the next Mecha Drailia you activate this turn costs U less.",
      trigger: { event: "attackDeclared" },
      condition: { type: "selfAttached" },
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "opponent",
            zones: ["clash"],
            cardTypes: ["clash"],
            hasCounter: "bounty",
          },
          effects: [
            {
              type: "banish",
              target: {
                type: "card",
                controller: "opponent",
                zones: ["clash"],
                cardTypes: ["clash"],
                hasCounter: "bounty",
                chosen: true,
              },
            },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "nextCostReduction",
                  controller: "friendly",
                  untilEndOfTurn: true,
                  color: "blue",
                  amount: 1,
                  planets: ["Mecha Drailia"],
                  scope: "trapActivation",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
