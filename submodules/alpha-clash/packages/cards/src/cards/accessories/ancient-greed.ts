//
// Ancient Greed (ac-ac6-059) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/ancient-greed.generated.ts";

export const AncientGreed = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Engage: Discard a card.",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [{ type: "discard", controller: "friendly", amount: 1 }],
    },
    // "Whenever you discard two or more cards in the same turn": the second
    // (and later) discard of a turn satisfies the count and picks the victim
    // at resolution time (rule 113.6).
    {
      kind: "triggered",
      text: "Whenever you discard two or more cards in the same turn, send target Accessory to Oblivion.",
      trigger: { event: "cardDiscarded" },
      observer: { controller: "friendly" },
      condition: {
        type: "discardCount",
        controller: "friendly",
        comparison: { operator: "gte", value: 2 },
      },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", controller: "any", cardTypes: ["accessory"] },
          prompt: "Send target Accessory to Oblivion",
          effects: [
            {
              type: "sendToOblivion",
              target: { type: "card", controller: "any", cardTypes: ["accessory"], chosen: true },
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever you discard five or more cards in the same turn, you may put target Relic with an initial resource cost of three or less from any Oblivion into your Accessory Zone.",
      trigger: { event: "cardDiscarded" },
      observer: { controller: "friendly" },
      condition: {
        type: "discardCount",
        controller: "friendly",
        comparison: { operator: "gte", value: 5 },
      },
      effects: [
        {
          type: "tutor",
          controller: "any",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["accessory"],
            subtypes: ["relic"],
            costAtMost: 3,
            zones: ["oblivion"],
          },
          destination: "accessoryZone",
          amount: 1,
        },
      ],
    },
  ],
});
