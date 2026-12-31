import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-contagion-commander.generated.ts";

export const PestilenceContagionCommander = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Give each friendly non-Clash permanent one Toxic counter per friendly Pestilence Clash.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "addCounters",
          target: {
            type: "card",
            zones: ["contender", "accessory", "clashground", "clash"],
            controller: "friendly",
            cardTypes: ["contender", "accessory", "clashground", "action"],
          },
          counter: "toxic",
          amount: {
            type: "count",
            target: {
              type: "card",
              zones: ["clash"],
              controller: "friendly",
              cardTypes: ["clash"],
              characterName: "Pestilence",
            },
          },
        },
      ],
    },
  ],
});
