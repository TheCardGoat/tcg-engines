import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/shadowblade-agent-of-the-shadows.generated.ts";

export const ShadowbladeAgentOfTheShadows = defineCard(acPrintedCard, {
  symbols: ["destroyer"],
  abilities: [
    {
      kind: "triggered",
      text: "Once per turn, may draw when an opposing card with a Bounty Counter leaves play.",
      healthThreshold: 25,
      trigger: { event: "leavesPlay" },
      observer: { controller: "opponent", hasCounter: "bounty" },
      oncePerTurn: true,
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "After resolving a Mecha Drailia Ambush, may mark target opposing Clash card.",
      trigger: { event: "ambushResolved" },
      observer: { planets: ["Mecha Drailia"] },
      optional: true,
      effects: [
        {
          type: "addCounters",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
          counter: "bounty",
          amount: 1,
        },
      ],
    },
    {
      kind: "triggered",
      text: "When marking an opposing Clash for the first time each turn, target Mecha Drailia card gets +1/+1.",
      healthThreshold: 12,
      trigger: { event: "firstOpposingBounty" },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            zones: ["clash", "accessory", "contender", "clashground"],
            planets: ["Mecha Drailia"],
            chosen: true,
          },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "static",
      text: "+1 attack while opposing Clash cards have at least two Bounty Counters in total.",
      condition: {
        type: "counterTotal",
        target: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
        counter: "bounty",
        comparison: { operator: "gte", value: 2 },
      },
      statMod: { target: { type: "source" }, attack: 1, defense: 0 },
    },
  ],
});
