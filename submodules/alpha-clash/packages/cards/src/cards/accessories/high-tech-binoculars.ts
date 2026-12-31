import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/high-tech-binoculars.generated.ts";
import { outnumbered } from "../../authoring/nexus.ts";
export const HighTechBinoculars = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  entersEngagedUnless: {
    type: "cardCount",
    target: {
      type: "card",
      zones: ["contender"],
      controller: "friendly",
      cardTypes: ["contender"],
      affiliations: ["progenitor"],
    },
    comparison: { operator: "gte", value: 1 },
  },
  abilities: [
    {
      kind: "activated",
      text: "Engage: With fewer Accessories, reduce the next non-Trap Accessory by G.",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "conditional",
          condition: outnumbered,
          then: [
            {
              type: "nextCostReduction",
              controller: "friendly",
              amount: 1,
              color: "green",
              cardAlternatives: [
                { cardTypes: ["accessory"], subtypes: ["weapon", "contender-weapon", "relic"] },
              ],
              untilEndOfTurn: true,
            },
          ],
        },
      ],
    },
    {
      kind: "activated",
      text: "Engage: With fewer Clash cards, reduce the next Clash card by G.",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "compareClashCardCounts",
            controller: "friendly",
            comparedTo: "opponent",
            operator: "lt",
          },
          then: [
            {
              type: "nextCostReduction",
              controller: "friendly",
              amount: 1,
              color: "green",
              cardTypes: ["clash"],
              untilEndOfTurn: true,
            },
          ],
        },
      ],
    },
  ],
});
