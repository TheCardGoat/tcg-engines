import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/fangyin-defender-of-drak-aroth.generated.ts";

export const FangyinDefenderOfDrakAroth = defineCard(acPrintedCard, {
  symbols: ["destroyer"],
  abilities: [
    {
      kind: "triggered",
      text: "Challenge. Temper a friendly Weapon.",
      healthThreshold: 25,
      trigger: { event: "dealtClashDamageToContender" },
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            zones: ["clash", "accessory"],
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon", "contender-weapon"],
          },
          min: 0,
          max: 1,
          prompt: "Temper a Weapon?",
          then: [
            { type: "addCounters", counter: "temper", target: { type: "selected" }, amount: 1 },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Once per turn, your Dragons may ready your Contender on Victory.",
      grantAbility: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          affiliations: ["dragon"],
        },
        ability: {
          kind: "triggered",
          text: "Victory. You may ready your Contender.",
          trigger: { event: "victory" },
          oncePerTurn: true,
          oncePerGrantingCard: true,
          optional: true,
          effects: [{ type: "ready", target: { type: "contender", controller: "friendly" } }],
        },
      },
    },
    {
      kind: "triggered",
      text: "At turn start, you may engage a Dragon to give this Flight or Necrotic.",
      healthThreshold: 15,
      trigger: { event: "startOfTurn" },
      effects: [
        {
          type: "selectCards",
          min: 0,
          max: 1,
          prompt: "Engage a Dragon?",
          target: {
            type: "card",
            controller: "friendly",
            status: "ready",
            affiliations: ["dragon"],
            zones: ["contender", "accessory", "clash", "clashground"],
          },
          then: [
            {
              type: "engage",
              target: { type: "selected" },
              thenIfEngaged: [
                {
                  type: "chooseOne",
                  duringResolution: true,
                  prompt: "Choose a keyword",
                  options: [
                    {
                      label: "Flight",
                      effects: [
                        {
                          type: "gainKeyword",
                          target: { type: "source" },
                          duration: "endOfTurn",
                          keyword: "flight",
                        },
                      ],
                    },
                    {
                      label: "Necrotic",
                      effects: [
                        {
                          type: "gainKeyword",
                          target: { type: "source" },
                          duration: "endOfTurn",
                          keyword: "necrotic",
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
    },
  ],
});
