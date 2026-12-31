import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/webber-demolitions-agent.generated.ts";

export const WebberDemolitionsAgent = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When you attach your Weapon to an opposing Clash, you may engage to draw one card.",
      healthThreshold: 25,
      trigger: { event: "attached" },
      observer: {
        controller: "friendly",
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        attachedToOpposingClash: true,
      },
      optional: true,
      cost: { kind: "engage", target: { type: "source" } },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "static",
      text: "+1 defense while you control a Weapon on an opposing Clash.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clash", "accessory"],
          controller: "friendly",
          cardTypes: ["accessory"],
          subtypes: ["weapon"],
          attachedTo: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
          },
        },
        comparison: { operator: "gte", value: 1 },
      },
      statMod: { target: { type: "source" }, attack: 0, defense: 1 },
    },
    {
      kind: "static",
      text: "Your Alpha Hunter Clash cards gain 1 defense while you control three or more attached Weapons.",
      healthThreshold: 15,
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clash", "accessory"],
          controller: "friendly",
          cardTypes: ["accessory"],
          subtypes: ["weapon", "contender-weapon"],
          attached: true,
        },
        comparison: { operator: "gte", value: 3 },
      },
      statMod: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          affiliations: ["alpha-hunter"],
        },
        attack: 0,
        defense: 1,
      },
    },
  ],
});
