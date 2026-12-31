import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/syndicate-member-tech-overlord.generated.ts";

export const SyndicateMemberTechOverlord = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["savior"] }],
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Find a non-Unrivaled Accessory of cost two or less and put it into play.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "selectCards",
          prompt: "Search for an Accessory",
          min: 0,
          max: 1,
          target: {
            type: "card",
            zones: ["deck"],
            controller: "friendly",
            cardTypes: ["accessory"],
            costAtMost: 2,
            excludeKeywords: ["unrivaled"],
          },
          then: [
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "selected" },
              destination: "accessoryZone",
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Accumulate after a Challenge.",
      trigger: { event: "dealtClashDamageToContender" },
      effects: [{ type: "accumulate" }],
    },
  ],
});
