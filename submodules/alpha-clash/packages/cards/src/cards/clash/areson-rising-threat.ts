//
// Areson, Rising Threat (ac-ac7-149) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/areson-rising-threat.generated.ts";

export const AresonRisingThreat = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "War Minion tokens get +1/+1.",
      statMod: {
        target: { type: "card", tokenOnly: true, exactNames: ["War Minion"] },
        attack: 1,
        defense: 1,
      },
    },
    {
      kind: "static",
      text: "This gets +1/+0 for each War Minion token in play.",
      statMod: {
        target: { type: "self" },
        attack: {
          type: "count",
          times: 1,
          target: { type: "card", tokenOnly: true, exactNames: ["War Minion"] },
        },
      },
    },
    {
      kind: "triggered",
      text: "Trigger - Victory (RR): Banish target Clash card from any Oblivion. If you do, put X 1/1 red [Harbinger Symbol] War Minion Clash tokens into play where X equals the initial resource cost of the banished card.",
      trigger: { event: "victory" },
      cost: { kind: "resources", cost: { total: 2, pips: { red: 2 } } },
      effects: [
        {
          type: "banish",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            zones: ["oblivion"],
            chosen: true,
          },
          bind: "banished",
        },
        {
          type: "createTokens",
          token: {
            name: "War Minion",
            cardType: "clash",
            attack: 1,
            defense: 1,
            colors: ["red"],
            affiliation: "harbinger",
          },
          amount: {
            type: "boundProperty",
            binding: "banished",
            property: "resourceCostTotal",
          },
        },
      ],
    },
  ],
});
