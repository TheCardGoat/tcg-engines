import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/tempest-vengeance.generated.ts";

export const TempestVengeance = defineCard(acPrintedCard, {
  conditionalAttachCost: {
    reduction: {
      color: "red",
      target: { type: "card", zones: ["clashground"], controller: "friendly", limit: 1 },
    },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached card gets +1/+0.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 1 },
    },
    {
      kind: "activated",
      text: "Engage: If attached, distract target opposing Clash card.",
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "conditional",
          condition: { type: "selfAttached" },
          then: [
            {
              type: "distract",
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
      ],
    },
    {
      kind: "activated",
      text: "Counter - Attack: Engage to boost the host and with Conquer distract the attacker.",
      counter: "attack",
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "conditional",
          condition: { type: "selfAttached" },
          then: [
            { type: "modifyStats", target: { type: "self" }, attack: 2, duration: "endOfClash" },
            {
              type: "conditional",
              condition: {
                type: "cardCount",
                target: {
                  type: "card",
                  zones: ["clashground"],
                  controller: "friendly",
                  cardTypes: ["clashground"],
                },
                comparison: { operator: "gte", value: 1 },
              },
              then: [
                {
                  type: "distract",
                  target: {
                    type: "card",
                    zones: ["clash"],
                    controller: "opponent",
                    cardTypes: ["clash"],
                    attacking: true,
                  },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Conquer: Ready this at the end of the turn.",
      trigger: { event: "endOfTurn", eachPlayer: true },
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clashground"],
          controller: "friendly",
          cardTypes: ["clashground"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      recheckConditionOnResolution: true,
      effects: [{ type: "ready", target: { type: "source" } }],
    },
  ],
});
