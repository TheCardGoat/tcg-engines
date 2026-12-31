import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-manifested.generated.ts";

export const ClarityManifested = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "Search for a qualifying Action and grant Manifest to your first play of that name this turn.",
      effects: [
        {
          type: "selectCards",
          prompt: "Reveal an Unrivaled or Basic Action that can target a card in play, or decline.",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["action"],
            zones: ["deck"],
            basicOrUnrivaled: true,
            actionCanTargetInPlay: true,
          },
          min: 0,
          max: 1,
          then: [
            { type: "revealCards", target: { type: "selected", zones: ["deck"] } },
            {
              type: "tutor",
              target: { type: "selected", zones: ["deck"] },
              controller: "friendly",
              allowUnrivaled: true,
              destination: "hand",
            },
            { type: "grantNamedManifest", target: { type: "selected", zones: ["hand"] } },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "With Haven, opposing Clash cards are also Alpha for your effects.",
      opposingClashAffiliationForEffects: { affiliation: "alpha", whileControlling: "Haven" },
    },
  ],
});
