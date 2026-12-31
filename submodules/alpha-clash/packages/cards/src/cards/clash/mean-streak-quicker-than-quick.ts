import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-quicker-than-quick.generated.ts";
export const MeanStreakQuickerThanQuick = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: Until turn end, grant the Contender-damage hand discard and draw ability.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "grantAbility",
          target: { type: "source" },
          duration: "endOfTurn",
          ability: {
            kind: "triggered",
            text: "When this deals clash damage to a Contender, with five friendly Streak Counters, that player discards their hand then draws one fewer cards.",
            trigger: { event: "dealtClashDamageToContender" },
            condition: {
              type: "counterTotal",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["clash"],
              },
              counter: "streak",
              comparison: { operator: "gte", value: 5 },
            },
            effects: [
              {
                type: "bindTarget",
                target: { type: "eventCard" },
                binding: "damaged",
                controllerBinding: "damagedController",
              },
              {
                type: "playerChoice",
                controller: "friendly",
                controllerBinding: "damagedController",
                effects: [
                  {
                    type: "discard",
                    controller: "friendly",
                    amount: {
                      type: "count",
                      target: { type: "card", controller: "friendly", zones: ["hand"] },
                    },
                  },
                  {
                    type: "draw",
                    controller: "friendly",
                    amount: { type: "discardedCount", minus: 1 },
                  },
                ],
              },
            ],
          },
        },
      ],
    },
  ],
});
