import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/entropy-the-progenitor-of-chaos.generated.ts";

export const EntropyTheProgenitorOfChaos = defineCard(acPrintedCard, {
  symbols: ["sentinel"],
  affinity: "colorless",
  abilities: [
    {
      kind: "static",
      text: "Reduce each health gain by one. Set resources face down.",
      reduceHealthGain: 1,
      faceDownResources: true,
    },
    {
      kind: "static",
      text: "Lose one health for each specific resource and treat it as colorless.",
      healthThreshold: 40,
      paySpecificAsColorless: true,
    },
    {
      kind: "activated",
      text: "Counter - Attack. The attacker puts a random card from hand under their deck, then draws a card.",
      counter: "attack",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 25 },
      },
      effects: [
        {
          type: "handToDeck",
          controller: "opponent",
          destination: "bottomOfDeck",
          oneAtRandom: true,
        },
        { type: "draw", controller: "opponent", amount: 1 },
      ],
    },
    {
      kind: "static",
      text: "Gain one attack for each ten cards in your Banish Zone.",
      healthThreshold: 25,
      statMod: {
        target: { type: "self" },
        attack: {
          type: "count",
          target: { type: "card", zones: ["banished"], controller: "friendly" },
          times: 0.1,
        },
      },
    },
  ],
});
