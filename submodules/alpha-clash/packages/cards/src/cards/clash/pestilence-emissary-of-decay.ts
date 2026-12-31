//
// Pestilence, Emissary of Decay (ac-ac3-041) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-emissary-of-decay.generated.ts";

// "All non-[Harbinger symbol] Clash cards get -1/-1 until end of turn for
// each card discarded this way": the discardedCount amount reads the scratch
// written by the discard effect in the same option resolution.
const decayMod = {
  type: "modifyStats",
  target: {
    type: "card",
    controller: "any",
    cardTypes: ["clash"],
    excludeAffiliations: ["harbinger"],
  },
  attack: { type: "discardedCount", times: -1 },
  defense: { type: "discardedCount", times: -1 },
  duration: "endOfTurn",
} as const;

export const PestilenceEmissaryOfDecay = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may discard up to two cards. Then all non-[Harbinger symbol] Clash cards get -1/-1 until end of turn for each card discarded this way.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "chooseOne",
          prompt: "Discard up to two cards?",
          options: [
            {
              label: "Discard two cards",
              effects: [{ type: "discard", controller: "friendly", amount: 2 }, decayMod],
            },
            {
              label: "Discard one card",
              effects: [{ type: "discard", controller: "friendly", amount: 1 }, decayMod],
            },
            { label: "Discard no cards", effects: [decayMod] },
          ],
        },
      ],
    },
  ],
});
