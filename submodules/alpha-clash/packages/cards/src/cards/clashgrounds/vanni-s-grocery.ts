//
// Vanni's Grocery (ac-ac4-091) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/vanni-s-grocery.generated.ts";

export const VanniSGrocery = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Blue Clash cards get +1/+0.",
      statMod: {
        target: { type: "card", controller: "any", cardTypes: ["clash"], colors: ["blue"] },
        attack: 1,
        defense: 0,
      },
    },
    {
      kind: "triggered",
      text: "Trigger - Enter: If there are one or more Bounty Counters among Clash cards you don't control, each opponent diminishes two cards.",
      trigger: { event: "enterPlay" },
      condition: {
        type: "counterTotal",
        target: {
          type: "card",
          controller: "opponent",
          cardTypes: ["clash"],
        },
        counter: "bounty",
        comparison: { operator: "gte", value: 1 },
      },
      effects: [{ type: "diminish", controller: "opponent", amount: 2 }],
    },
    {
      kind: "triggered",
      text: "Trigger - Enter: If you have two or more Streak Counters among Clash cards you control, draw one card.",
      trigger: { event: "enterPlay" },
      condition: {
        type: "counterTotal",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
        },
        counter: "streak",
        comparison: { operator: "gte", value: 2 },
      },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Trigger - Enter: If you have three or more Collection Counters among Relics you control, target Contender gains three health.",
      trigger: { event: "enterPlay" },
      condition: {
        type: "counterTotal",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["accessory"],
          subtypes: ["relic"],
        },
        counter: "collection",
        comparison: { operator: "gte", value: 3 },
      },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "contender", controller: "any" },
          effects: [
            {
              type: "gainHealth",
              controller: "friendly",
              target: { type: "contender", controller: "any", chosen: true },
              amount: 3,
            },
          ],
        },
      ],
    },
  ],
});
