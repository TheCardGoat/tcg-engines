import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/shugaboo-trusted-companion.generated.ts";
export const ShugabooTrustedCompanion = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  attachRestriction: {
    text: "Only a Mean-Streak Contender.",
    host: { type: "card", cardTypes: ["contender"], nameIncludes: "Mean-Streak" },
  },
  abilities: [
    {
      kind: "triggered",
      text: "Enter: You may ready a friendly Clash, then put two Streak Counters on it.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
          effects: [
            {
              type: "ready",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["clash"],
                chosen: true,
              },
            },
            {
              type: "addCounters",
              counter: "streak",
              amount: 2,
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["clash"],
                chosen: true,
              },
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Attached Contender gets +1/+0 and Superspeed.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1 },
      grantKeyword: { target: { type: "self" }, keyword: "superspeed" },
    },
    {
      kind: "triggered",
      text: "When attached Contender attacks, you may send this Weapon. If you do, add one Streak Counter to each friendly Clash already carrying Streak Counters.",
      trigger: { event: "attackDeclared" },
      condition: { type: "selfAttached" },
      optional: true,
      effects: [
        { type: "sendToOblivion", target: { type: "source" } },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "addCounters",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["clash"],
                hasCounter: "streak",
              },
              counter: "streak",
              amount: 1,
            },
          ],
        },
      ],
    },
  ],
});
