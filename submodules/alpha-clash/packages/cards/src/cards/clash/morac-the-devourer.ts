import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/morac-the-devourer.generated.ts";
export const MoracTheDevourer = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  counterTags: ["counter-attack"],
  ambushCost: {
    default: { total: 2, pips: { black: 2 } },
    portalOpen: { total: 1, pips: { black: 1 } },
  },
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: You may search for a non-Morac, non-Unrivaled Discarded Clash costing three or less, reveal it, put it into hand, then shuffle.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["deck"],
            cardTypes: ["clash"],
            affiliations: ["discarded"],
            costAtMost: 3,
            excludeKeywords: ["unrivaled"],
            excludeCharacterName: "Morac",
          },
          min: 0,
          max: 1,
          then: [
            { type: "revealCards", target: { type: "selected", zones: ["deck"] } },
            { type: "returnToHand", target: { type: "selected", zones: ["deck"] } },
            { type: "shuffleDeck", controller: "friendly" },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "This card deals double clash damage to Alpha Clash cards.",
      clashDamageMultiplier: { affiliations: ["alpha"], multiplier: 2 },
    },
  ],
});
