import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/mean-streak-ready-to-brawl.generated.ts";
const friendlyClash = {
  type: "card",
  controller: "friendly",
  cardTypes: ["clash"],
  zones: ["clash"],
} as const;
const streaked = { ...friendlyClash, hasCounter: "streak" } as const;
export const MeanStreakReadyToBrawl = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Once per turn, during your Primary Phase, move any number of Streak Counters from a Clash you control to another Clash you control.",
      oncePerTurn: true,
      phase: "primary",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 30 },
      },
      effects: [
        {
          type: "selectCards",
          prompt: "Choose a Clash to move Streak Counters from",
          target: friendlyClash,
          min: 1,
          max: 1,
          then: [
            {
              type: "bindTarget",
              binding: "counterSource",
              target: { type: "selected", zones: ["clash"] },
            },
            {
              type: "selectCards",
              prompt: "Choose a different Clash to receive Streak Counters",
              target: { ...friendlyClash, excludeBinding: "counterSource" },
              min: 1,
              max: 1,
              then: [
                {
                  type: "conditional",
                  condition: {
                    type: "targetIsLegal",
                    target: { type: "selected", zones: ["clash"] },
                  },
                  then: [
                    {
                      type: "chooseCount",
                      controller: "friendly",
                      max: {
                        type: "counterTotal",
                        target: { type: "bound", binding: "counterSource" },
                        counter: "streak",
                      },
                      prompt: "How many Streak Counters do you want to move?",
                      then: [
                        {
                          type: "moveCounters",
                          source: { type: "bound", binding: "counterSource" },
                          target: { type: "selected", zones: ["clash"] },
                          counter: "streak",
                          amount: { type: "chosenCount" },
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
    {
      kind: "static",
      text: "Friendly Clash cards with Streak Counters get Trigger - Defeat: You may draw one card.",
      healthThreshold: 30,
      grantAbility: {
        target: streaked,
        ability: {
          kind: "triggered",
          text: "Trigger - Defeat: You may draw one card.",
          trigger: { event: "defeated" },
          optional: true,
          effects: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      },
    },
    {
      kind: "static",
      text: "Friendly Clash cards with Streak Counters get +1/+1 and Superspeed.",
      healthThreshold: 10,
      statMod: { target: streaked, attack: 1, defense: 1 },
      grantKeyword: { target: streaked, keyword: "superspeed" },
    },
  ],
});
