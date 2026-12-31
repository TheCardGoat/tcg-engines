import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/target-acquired.generated.ts";

export const TargetAcquired = defineCard(acPrintedCard, {
  effects: [
    {
      type: "empower",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
    },
  ],
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Attached card gets -1/-1 and Daunting.",
      statMod: { target: { type: "self" }, attack: -1, defense: -1 },
      grantKeyword: { target: { type: "self" }, keyword: "daunting" },
    },
    {
      kind: "static",
      condition: {
        type: "allOf",
        conditions: [
          { type: "selfAttached" },
          {
            type: "cardCount",
            target: {
              type: "card",
              controller: "friendly",
              zones: ["contender"],
              nameIncludes: "Mecha Drailia",
            },
            comparison: { operator: "gte", value: 1 },
          },
        ],
      },
      text: "With Mecha Drailia the holder gains a Defeat effect.",
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Trigger - Defeat: Give a friendly Clash card Bounty and return the attached Target Acquired.",
          trigger: { event: "defeated" },
          effects: [
            {
              type: "addCounters",
              target: {
                type: "card",
                zones: ["clash"],
                controller: "friendly",
                cardTypes: ["clash"],
                chosen: true,
              },
              counter: "bounty",
              amount: 1,
            },
            {
              type: "endEmpowerment",
              attachment: { type: "bound", binding: "grantingCard" },
              destination: "hand",
            },
          ],
        },
      },
    },
  ],
});
