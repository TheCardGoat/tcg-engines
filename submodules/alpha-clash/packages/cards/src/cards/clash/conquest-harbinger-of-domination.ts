import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/conquest-harbinger-of-domination.generated.ts";
export const ConquestHarbingerOfDomination = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "While the Portal is open, this card gets Close Combat.",
      condition: { type: "portal", open: true },
      grantKeyword: { target: { type: "source" }, keyword: "close-combat" },
    },
    {
      kind: "triggered",
      text: "Trigger - Victory: You may put a [Conquest] Clash card with a resource cost of three or less from your hand into play without paying its resource cost.",
      trigger: { event: "victory" },
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["hand"],
            cardTypes: ["clash"],
            characterName: "Conquest",
            costAtMost: 3,
          },
          moveRequirement: "clash",
          min: 0,
          max: 1,
          then: [
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "selected", zones: ["hand"] },
              destination: "clash",
              amount: 1,
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Challenge: Until end of turn, the next [Conquest] Clash card or Weapon you play costs W less.",
      trigger: { event: "dealtClashDamageToContender" },
      effects: [
        {
          type: "nextCostReduction",
          controller: "friendly",
          amount: 1,
          color: "white",
          untilEndOfTurn: true,
          cardAlternatives: [
            { cardTypes: ["clash"], characterName: "Conquest" },
            { cardTypes: ["accessory"], subtypes: ["weapon"] },
          ],
        },
      ],
    },
  ],
});
