import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/haven-biding-time.generated.ts";

export const HavenBidingTime = defineCard(acPrintedCard, {
  openingEffects: [
    {
      type: "selectCards",
      prompt: "Choose a Relic to start with or decline",
      target: {
        type: "card",
        zones: ["deck"],
        controller: "friendly",
        cardTypes: ["accessory"],
        subtypes: ["relic"],
        costAtMost: 2,
      },
      min: 0,
      max: 1,
      then: [
        {
          type: "tutor",
          target: { type: "selected", zones: ["deck"] },
          controller: "friendly",
          destination: "accessoryZone",
          amount: 1,
        },
      ],
    },
    { type: "shuffleDeck", controller: "friendly" },
  ],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "contenderLostHealth" },
      healthThreshold: 20,
      text: "Once on your turn when losing health, may add a Collection counter to a friendly Relic.",
      condition: { type: "activeTurn", owner: "friendly" },
      optional: true,
      oncePerTurn: true,
      effects: [
        {
          type: "addCounters",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["accessory"],
            cardTypes: ["accessory"],
            subtypes: ["relic"],
            chosen: true,
          },
          amount: 1,
          counter: "collection",
        },
      ],
    },
    {
      kind: "triggered",
      trigger: { event: "startOfTurn" },
      healthThreshold: 12,
      text: "Your opponent reveals a random card from hand, then puts it on the bottom of their deck.",
      effects: [{ type: "revealRandomToBottom", controller: "opponent" }],
    },
  ],
});
