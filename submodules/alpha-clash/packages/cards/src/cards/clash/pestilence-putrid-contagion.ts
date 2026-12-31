//
// Pestilence, Putrid Contagion (ac-ac4-047) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-putrid-contagion.generated.ts";

const enterEffects = [
  { type: "discard", controller: "opponent", amount: 1, bind: "discarded" },
  {
    type: "conditional",
    condition: {
      type: "allOf",
      conditions: [
        { type: "discardedCountAtLeast", value: 1 },
        {
          type: "not",
          condition: { type: "boundCardType", binding: "discarded", cardTypes: ["clash"] },
        },
      ],
    },
    then: [{ type: "loseHealth", controller: "opponent", amount: 3 }],
  },
] as const satisfies readonly import("@tcg/alpha-clash-types").AcEffect[];

export const PestilencePutridContagion = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Each opponent discards one card. If a non-Clash card was discarded this way, that player's Contender loses three health.",
      trigger: { event: "enterPlay" },
      effects: enterEffects,
    },
    {
      kind: "triggered",
      text: "At the start of your turn, if the Portal is open, you may resolve this card's Trigger - Enter effect as though it just entered play.",
      trigger: { event: "startOfTurn" },
      condition: { type: "portal", open: true },
      optional: true,
      effects: enterEffects,
    },
  ],
});
