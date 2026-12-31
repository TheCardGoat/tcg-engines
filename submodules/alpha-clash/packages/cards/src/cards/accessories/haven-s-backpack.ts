//
// Haven's Backpack (ac-ac2-122) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/haven-s-backpack.generated.ts";

export const HavenSBackpack = defineCard(acPrintedCard, {
  keywords: ["safeguard", "unrivaled"],
  abilities: [
    {
      kind: "triggered",
      text: "At the start of your turn, put one Collection Counter on target Relic you control, then if this card has 25 or more Collection Counters, you win the game.",
      trigger: {
        event: "startOfTurn",
      },
      effects: [
        {
          type: "addCounters",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["relic"],
            chosen: true,
          },
          counter: "collection",
          amount: 1,
        },
        {
          type: "conditional",
          condition: {
            type: "counterCount",
            counter: "collection",
            comparison: { operator: "gte", value: 25 },
          },
          then: [
            {
              type: "winTheGame",
              controller: "friendly",
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "If this card has 10 or more Collection Counters, (Rogue symbol) Clash cards you control get +0/+1.",
      condition: {
        type: "counterCount",
        counter: "collection",
        comparison: { operator: "gte", value: 10 },
      },
      statMod: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          affiliations: ["rogue"],
        },
        defense: 1,
      },
    },
    {
      kind: "static",
      text: "If this card has 20 or more Collection Counters, (Rogue symbol) Clash cards you control get +1/+1.",
      condition: {
        type: "counterCount",
        counter: "collection",
        comparison: { operator: "gte", value: 20 },
      },
      statMod: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          affiliations: ["rogue"],
        },
        attack: 1,
        defense: 1,
      },
    },
  ],
});
