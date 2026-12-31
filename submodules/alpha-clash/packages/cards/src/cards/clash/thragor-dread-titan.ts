//
// Thragor, Dread Titan (ac-ac6-175) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/thragor-dread-titan.generated.ts";

export const ThragorDreadTitan = defineCard(acPrintedCard, {
  keywords: ["breakthrough", "unrivaled"],
  replay: { text: "This card can be played from Oblivion." },
  playCondition: {
    text: "This card can't be played from hand.",
    condition: { type: "selfInZone", zone: "oblivion" },
  },
  cannotPutIntoPlay: true,
  selfCostReduction: {
    pips: { black: 1, green: 1 },
    condition: {
      type: "allOf",
      conditions: [
        {
          type: "cardCount",
          target: { type: "card", controller: "friendly", characterName: "Thragor" },
          comparison: { operator: "gte", value: 1 },
        },
        {
          type: "cardCount",
          target: { type: "card", controller: "friendly", characterName: "Cadavros" },
          comparison: { operator: "gte", value: 1 },
        },
      ],
    },
  },
  abilities: [
    {
      kind: "static",
      text: "While this card is in your Oblivion, cards in your Oblivion can't be targeted by opponents' cards or effects.",
      condition: { type: "selfInZone", zone: "oblivion" },
      targetGuard: {
        target: { type: "card", controller: "friendly", zones: ["oblivion"] },
        opponentsOnly: true,
      },
    },
    {
      kind: "static",
      text: "This card gets +1/+1 for each Clash card in every Oblivion.",
      statMod: {
        target: { type: "self" },
        attack: {
          type: "count",
          times: 1,
          target: { type: "card", cardTypes: ["clash"], zones: ["oblivion"], controller: "any" },
        },
        defense: {
          type: "count",
          times: 1,
          target: { type: "card", cardTypes: ["clash"], zones: ["oblivion"], controller: "any" },
        },
      },
    },
  ],
});
