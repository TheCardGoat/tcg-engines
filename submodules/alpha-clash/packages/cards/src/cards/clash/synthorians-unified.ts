import { SYNTHORIAN } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/synthorians-unified.generated.ts";
import { merge } from "../../authoring/synthoria.ts";
const friendly = {
  type: "card",
  zones: ["clash", "clashground", "accessory", "contender"],
  controller: "friendly",
  planets: ["Synthoria"],
} as const;
export const SynthoriansUnified = defineCard(acPrintedCard, {
  keywords: ["awe-factor", "unrivaled"],
  keywordValues: { merge: 7 },
  alternateCost: merge(7),
  selfCostReduction: {
    conditionalPips: [
      {
        condition: {
          type: "cardCount",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "friendly",
            cardTypes: ["clash"],
            exactNames: ["Synthorian"],
            tokenOnly: true,
          },
          comparison: { operator: "gte", value: 3 },
        },
        pips: { blue: 1, green: 1 },
      },
    ],
  },
  abilities: [
    {
      kind: "static",
      text: "X counts all Synthoria cards you control.",
      keywordCountValue: { keyword: "awe-factor", target: friendly },
    },
    {
      kind: "static",
      text: "Other Synthoria cards you control get +1/+1.",
      statMod: { target: { ...friendly, excludeSelf: true }, attack: 1, defense: 1 },
    },
    {
      kind: "activated",
      action: true,
      twicePerTurn: true,
      text: "Action (U/G): Create a Synthorian, up to twice per turn.",
      cost: { kind: "resources", cost: { total: 1, pips: { blue: 1 } } },
      alternateCosts: [{ kind: "resources", cost: { total: 1, pips: { green: 1 } } }],
      effects: [{ type: "createTokens", token: SYNTHORIAN, amount: 1 }],
    },
  ],
});
