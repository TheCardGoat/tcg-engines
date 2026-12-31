import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/frank-s-hotdog-stand.generated.ts";
export const FrankSHotdogStand = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Put one Streak Counter on target friendly Clash card.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "addCounters",
          target: {
            type: "card",
            cardTypes: ["clash"],
            zones: ["clash"],
            controller: "friendly",
            chosen: true,
          },
          counter: "streak",
          amount: 1,
        },
      ],
    },
    {
      kind: "static",
      text: "Earth Clash cards with at least two Streak Counters get Fortitude.",
      grantKeyword: {
        target: {
          type: "card",
          cardTypes: ["clash"],
          zones: ["clash"],
          controller: "any",
          planets: ["Earth"],
          hasCounter: "streak",
          counterAtLeast: 2,
        },
        keyword: "fortitude",
      },
    },
  ],
});
