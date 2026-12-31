import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/kheprius-the-scarab-master.generated.ts";

export const KhepriusTheScarabMaster = defineCard(acPrintedCard, {
  symbols: ["savior"],
  abilities: [
    {
      kind: "triggered",
      healthThreshold: 20,
      text: "When your effect returns one or more Clash cards to hand, put a Scarab Counter on target opposing Clash card.",
      trigger: { event: "returnedClashToHand" },
      effects: [
        {
          type: "addCounters",
          counter: "scarab",
          amount: 1,
          target: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "static",
      text: "Opposing Clash cards lose one attack per Scarab Counter.",
      statMod: {
        target: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
        attack: { perCounter: "scarab", times: -1 },
        defense: 0,
      },
    },
    {
      kind: "activated",
      action: true,
      phase: "primary",
      text: "Action. Remove three Scarab Counters from opposing Clash cards to draw one.",
      condition: {
        type: "counterTotal",
        target: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
        counter: "scarab",
        comparison: { operator: "gte", value: 3 },
      },
      effects: [
        {
          type: "removeCountersAmong",
          target: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
          counter: "scarab",
          min: 3,
          max: 3,
          then: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
    {
      kind: "static",
      text: "With an open Portal, opposing Clash cards move their Scarab Counters on Defeat.",
      healthThreshold: 10,
      condition: { type: "portal", open: true },
      grantAbility: {
        target: { type: "card", zones: ["clash"], controller: "opponent", cardTypes: ["clash"] },
        ability: {
          kind: "triggered",
          text: "Defeat. Move all Scarab Counters to another Clash card you control.",
          trigger: { event: "defeated" },
          condition: {
            type: "counterCount",
            counter: "scarab",
            comparison: { operator: "gt", value: 0 },
          },
          effects: [
            {
              type: "selectCards",
              target: {
                type: "card",
                zones: ["clash"],
                controller: "friendly",
                cardTypes: ["clash"],
                excludeSelf: true,
              },
              min: 1,
              max: 1,
              prompt: "Move all Scarab Counters to another friendly Clash card",
              then: [
                {
                  type: "moveCounters",
                  counter: "scarab",
                  source: { type: "source" },
                  target: { type: "selected" },
                  amount: { type: "counterTotal", target: { type: "source" }, counter: "scarab" },
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
