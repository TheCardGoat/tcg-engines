import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/whisper-ledger-syndicate.generated.ts";
import { ourRelics } from "../../authoring/nexus.ts";
const yourCards = {
  type: "card",
  zones: ["clash", "accessory", "clashground", "contender"],
  controller: "friendly",
} as const;
export const WhisperLedgerSyndicate = defineCard(acPrintedCard, {
  symbols: ["savior"],
  abilities: [
    {
      kind: "static",
      healthThreshold: 20,
      text: "Relics enter under your control with an additional Collection Counter.",
      additionalEntryCounter: { target: ourRelics, counter: "collection" },
    },
    {
      kind: "activated",
      cost: { kind: "engage", target: { type: "source" } },
      text: "Engage, remove two Collection Counters among your cards and draw one.",
      condition: {
        type: "allOf",
        conditions: [
          {
            type: "contenderHealth",
            controller: "friendly",
            comparison: { operator: "lte", value: 20 },
          },
          {
            type: "counterTotal",
            target: yourCards,
            counter: "collection",
            comparison: { operator: "gte", value: 2 },
          },
        ],
      },
      effects: [
        {
          type: "removeCountersAmong",
          min: 2,
          max: 2,
          target: yourCards,
          counter: "collection",
          then: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
    {
      kind: "static",
      healthThreshold: 12,
      text: "Send a non-token Relic to prevent two damage. If this prevents all the damage, add a Collection Counter to target Relic.",
      paidDamagePrevention: {
        target: yourCards,
        damageType: "any",
        send: { ...ourRelics, nonToken: true },
        limit: 2,
        effects: [
          {
            type: "selectCards",
            target: ourRelics,
            targeted: true,
            min: 1,
            max: 1,
            then: [
              {
                type: "addCounters",
                target: { type: "selected" },
                counter: "collection",
                amount: 1,
              },
            ],
          },
        ],
      },
    },
  ],
});
