import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/syndicate-perspective.generated.ts";

export const SyndicatePerspective = defineCard(acPrintedCard, {
  keywords: ["safeguard", "unrivaled"],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "startOfTurn" },
      text: "Accumulate, then you may remove one counter from target card.",
      effects: [
        { type: "accumulate" },
        {
          type: "removeCounters",
          amount: 1,
          target: {
            type: "declared",
            index: 0,
            optional: true,
            selector: { type: "card", zones: ["clash", "contender", "accessory", "clashground"] },
          },
        },
      ],
    },
    {
      kind: "static",
      text: "Each friendly Clash card with any counters gets +1/+1.",
      statMod: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          totalCountersAtLeast: 1,
        },
        attack: 1,
        defense: 1,
      },
    },
    {
      kind: "triggered",
      trigger: { event: "leavesPlay" },
      observer: { controller: "friendly", totalCountersAtLeast: 2 },
      text: "Engage this to draw when a card with at least two counters would leave.",
      cost: { kind: "engage", target: { type: "source" } },
      effects: [{ type: "draw", amount: 1, controller: "friendly" }],
    },
    {
      kind: "activated",
      action: true,
      text: "Remove two Collection Counters from this to draw a card.",
      cost: {
        kind: "removeCounters",
        target: { type: "source" },
        counter: "collection",
        amount: 2,
      },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
