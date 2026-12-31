import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/toxic-transfusion.generated.ts";

export const ToxicTransfusion = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  attachRestriction: {
    text: "Only Pestilence.",
    host: { type: "card", zones: ["contender"], characterName: "Pestilence" },
  },
  conditionalAttachCost: {
    reduction: {
      color: "green",
      counter: "toxic",
      target: {
        type: "card",
        controller: "friendly",
        zones: ["contender", "clash", "clashground", "accessory", "resource"],
      },
    },
  },
  abilities: [
    {
      kind: "static",
      text: "Move all Toxic Counters as a card leaves play. The host gets +0/+1 for the turn.",
      collectDepartingCounters: { counter: "toxic", hostDefense: 1 },
    },
    {
      kind: "activated",
      action: true,
      text: "Remove two Toxic Counters. Give a target Clash card -0/-2 this turn, or omit the target to draw.",
      condition: { type: "selfAttached" },
      cost: { kind: "removeCounters", target: { type: "source" }, amount: 2, counter: "toxic" },
      effects: [
        {
          type: "conditional",
          condition: { type: "targetDeclared", index: 0 },
          then: [
            {
              type: "modifyStats",
              target: {
                type: "declared",
                index: 0,
                optional: true,
                selector: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
              },
              defense: -2,
              duration: "endOfTurn",
            },
          ],
          otherwise: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});
