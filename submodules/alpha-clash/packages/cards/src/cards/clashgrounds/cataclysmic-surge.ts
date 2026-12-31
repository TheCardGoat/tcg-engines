import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/cataclysmic-surge.generated.ts";
export const CataclysmicSurge = defineCard(acPrintedCard, {
  keywords: ["irrefutable", "unrivaled"],
  deckRestrictions: [{ characterNames: ["The Absence"] }],
  abilities: [
    {
      kind: "triggered",
      text: "At the start of each player's turn, they must banish a card from hand or lose one health.",
      trigger: { event: "startOfTurn", eachPlayer: true },
      effects: [
        {
          type: "playerChoice",
          controller: "active",
          effects: [
            {
              type: "conditional",
              condition: {
                type: "cardCount",
                target: { type: "card", controller: "active", zones: ["hand"] },
                comparison: { operator: "gte", value: 1 },
              },
              then: [
                {
                  type: "chooseOne",
                  options: [
                    {
                      label: "Banish a card from your hand",
                      effects: [
                        {
                          type: "selectCards",
                          target: { type: "card", controller: "active", zones: ["hand"] },
                          min: 1,
                          max: 1,
                          then: [
                            {
                              type: "banish",
                              must: true,
                              target: { type: "selected", zones: ["hand"] },
                            },
                          ],
                        },
                      ],
                    },
                    {
                      label: "Lose one health",
                      effects: [{ type: "loseHealth", controller: "active", amount: 1 }],
                    },
                  ],
                },
              ],
              otherwise: [{ type: "loseHealth", controller: "active", amount: 1 }],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "When this or another card leaves play, banish it instead.",
      banishOnLeave: {
        // The movement layer checks whether the card actually leaves play (408.3, 409.7).
        target: { type: "card", controller: "any" },
      },
    },
    {
      kind: "static",
      text: "Your Absence Clash cards get +1/+1.",
      statMod: {
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash"],
          cardTypes: ["clash"],
          characterName: "The Absence",
        },
        attack: 1,
        defense: 1,
      },
    },
    {
      kind: "triggered",
      text: "Void: The next Absence Clash you play this turn costs one black resource less.",
      trigger: { event: "banished" },
      effects: [
        {
          type: "nextCostReduction",
          controller: "friendly",
          amount: 1,
          color: "black",
          cardAlternatives: [{ cardTypes: ["clash"], characterName: "The Absence" }],
          untilEndOfTurn: true,
        },
      ],
    },
  ],
});
