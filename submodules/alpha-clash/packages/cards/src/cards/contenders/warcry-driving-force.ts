import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/warcry-driving-force.generated.ts";

export const WarcryDrivingForce = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Draw when you first exhaust a card you control each turn.",
      healthThreshold: 25,
      trigger: { event: "firstFriendlyExhaust" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "On attack, you may exhaust Warcry so up to one of your Clash cards uses defense for clash damage this turn.",
      trigger: { event: "attackDeclared" },
      condition: { type: "isAttacker" },
      optional: true,
      cost: { kind: "exhaust", target: { type: "source" } },
      effects: [
        {
          type: "useDefenseForClashDamage",
          target: {
            type: "declared",
            index: 0,
            optional: true,
            selector: {
              type: "card",
              zones: ["clash"],
              controller: "friendly",
              cardTypes: ["clash"],
            },
          },
          untilEndOfTurn: true,
        },
      ],
    },
    {
      kind: "static",
      text: "Your Clash cards gain 1 defense in opposing Clash Phases while Warcry is exhausted.",
      healthThreshold: 15,
      condition: {
        type: "allOf",
        conditions: [
          { type: "activeTurn", owner: "opponent" },
          { type: "activePhase", name: "clash" },
          {
            type: "cardCount",
            target: { type: "card", zones: ["contender"], controller: "friendly", exhausted: true },
            comparison: { operator: "gte", value: 1 },
          },
        ],
      },
      statMod: {
        target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
        attack: 0,
        defense: 1,
      },
    },
  ],
});
