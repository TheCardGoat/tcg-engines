import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/mean-streak-unrestrained-force.generated.ts";

export const MeanStreakUnrestrainedForce = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Place two Streak Counters on a Clash card.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "addCounters",
          amount: 2,
          counter: "streak",
          target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
        },
      ],
    },
    {
      kind: "triggered",
      text: "Accumulate after a Victory.",
      trigger: { event: "victory" },
      effects: [{ type: "accumulate" }],
    },
    {
      kind: "static",
      text: "Three Streak Counters grant Superspeed.",
      condition: {
        type: "counterSum",
        controller: "friendly",
        counter: "streak",
        comparison: { operator: "gte", value: 3 },
      },
      grantKeyword: { target: { type: "self" }, keyword: "superspeed" },
    },
  ],
});
