import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/catalytic-fragment.generated.ts";

export const CatalyticFragment = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  abilities: [
    {
      kind: "activated",
      text: "Engage (R). Add a counter and diminish one card for each counter. Strengthen target friendly Clash card.",
      phase: "primary",
      cost: { kind: "resources", engageSource: true, cost: { total: 1, pips: { red: 1 } } },
      effects: [
        { type: "addCounters", target: { type: "source" }, amount: 1, counter: "counter" },
        {
          type: "diminish",
          controller: "friendly",
          amount: { type: "counterTotal", counter: "counter", target: { type: "source" } },
        },
        {
          type: "conditional",
          condition: {
            type: "counterCount",
            counter: "counter",
            comparison: { operator: "gte", value: 3 },
          },
          then: [
            {
              type: "modifyStats",
              attack: 2,
              defense: 2,
              target: {
                type: "card",
                zones: ["clash"],
                controller: "friendly",
                cardTypes: ["clash"],
                chosen: true,
              },
              duration: "startOfGrantedNextTurn",
            },
            {
              type: "gainKeyword",
              target: {
                type: "card",
                zones: ["clash"],
                controller: "friendly",
                cardTypes: ["clash"],
                chosen: true,
              },
              keyword: "safeguard",
              duration: "startOfGrantedNextTurn",
            },
          ],
          otherwise: [
            {
              type: "modifyStats",
              attack: 1,
              defense: 1,
              target: {
                type: "card",
                zones: ["clash"],
                controller: "friendly",
                cardTypes: ["clash"],
                chosen: true,
              },
              duration: "startOfGrantedNextTurn",
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "When you resolve a Discover, you may play this from Oblivion with one counter.",
      trigger: { event: "discoverResolved" },
      observer: { controller: "friendly" },
      condition: { type: "selfInZone", zone: "oblivion" },
      recheckConditionOnResolution: true,
      effects: [{ type: "playSourceFromOblivion", enterWithCounter: "counter" }],
    },
  ],
});
