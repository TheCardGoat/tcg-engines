//
// Thragor, Juggernaut of Ruin (ac-ac7-021) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/thragor-juggernaut-of-ruin.generated.ts";

export const ThragorJuggernautOfRuin = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: If your Contender is (Sentinel Symbol) or (Discarded Symbol) search your deck for a non-UnRivaled Clash card and put it into your Oblivion.",
      trigger: { event: "attackDeclared" },
      condition: {
        type: "not",
        condition: {
          type: "allOf",
          conditions: [
            {
              type: "not",
              condition: { type: "contenderHasSymbol", controller: "friendly", symbol: "sentinel" },
            },
            {
              type: "not",
              condition: {
                type: "contenderHasSymbol",
                controller: "friendly",
                symbol: "discarded",
              },
            },
          ],
        },
      },
      effects: [
        {
          type: "chooseOne",
          prompt: "Search for a non-Unrivaled Clash card",
          options: [
            {
              label: "Find a Clash card",
              effects: [
                {
                  type: "chooseTarget",
                  prompt: "Choose a Clash card for your Oblivion",
                  target: {
                    type: "card",
                    controller: "friendly",
                    zones: ["deck"],
                    cardTypes: ["clash"],
                    excludeKeywords: ["unrivaled"],
                  },
                  effects: [
                    {
                      type: "tutor",
                      controller: "friendly",
                      destination: "oblivion",
                      target: {
                        type: "card",
                        controller: "friendly",
                        zones: ["deck"],
                        cardTypes: ["clash"],
                        excludeKeywords: ["unrivaled"],
                        chosen: true,
                      },
                    },
                  ],
                },
              ],
            },
            { label: "Find no card", effects: [] },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Challenge: Banish X Clash cards from your Oblivion where X is equal to the damage dealt.",
      trigger: { event: "dealtClashDamageToContender" },
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            cardTypes: ["clash"],
          },
          min: { type: "eventAmount" },
          max: { type: "eventAmount" },
          then: [{ type: "banish", target: { type: "selected", zones: ["oblivion"] } }],
        },
      ],
    },
    {
      kind: "static",
      text: "This gets +1/+1 for each Clash card in your Oblivion.",
      statMod: {
        target: { type: "self" },
        attack: {
          type: "count",
          times: 1,
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["oblivion"],
          },
        },
        defense: {
          type: "count",
          times: 1,
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["oblivion"],
          },
        },
      },
    },
  ],
});
