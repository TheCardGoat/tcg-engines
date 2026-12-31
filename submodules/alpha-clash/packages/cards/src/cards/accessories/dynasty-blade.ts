import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/dynasty-blade.generated.ts";
export const DynastyBlade = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only a Cao Ling Contender.",
    host: { type: "card", cardTypes: ["contender"], nameIncludes: "Cao Ling" },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached Contender gets +1/+1 and deals double clash damage to Clash cards.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
      clashDamageMultiplier: { target: { type: "self" }, multiplier: 2 },
    },
    {
      kind: "triggered",
      text: "At your turn's end, if attached, you may send this Weapon; if you do, gain four health and optionally ready a Cao Ling and a Zhao Li Clash.",
      trigger: { event: "endOfTurn" },
      condition: { type: "selfAttached" },
      optional: true,
      effects: [
        { type: "sendToOblivion", target: { type: "source" } },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            { type: "gainHealth", controller: "friendly", amount: 4 },
            {
              type: "optional",
              prompt: "Ready Cao Ling?",
              effects: [
                {
                  type: "chooseTarget",
                  target: {
                    type: "card",
                    controller: "friendly",
                    zones: ["clash"],
                    cardTypes: ["clash"],
                    nameIncludes: "Cao Ling",
                  },
                  effects: [
                    {
                      type: "ready",
                      target: {
                        type: "card",
                        controller: "friendly",
                        zones: ["clash"],
                        cardTypes: ["clash"],
                        nameIncludes: "Cao Ling",
                        chosen: true,
                      },
                    },
                  ],
                },
              ],
            },
            {
              type: "optional",
              prompt: "Ready Zhao Li?",
              effects: [
                {
                  type: "chooseTarget",
                  target: {
                    type: "card",
                    controller: "friendly",
                    zones: ["clash"],
                    cardTypes: ["clash"],
                    nameIncludes: "Zhao Li",
                  },
                  effects: [
                    {
                      type: "ready",
                      target: {
                        type: "card",
                        controller: "friendly",
                        zones: ["clash"],
                        cardTypes: ["clash"],
                        nameIncludes: "Zhao Li",
                        chosen: true,
                      },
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
