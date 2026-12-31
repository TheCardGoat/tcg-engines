import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/gearwin-steampunk-engineer.generated.ts";

export const GearwinSteampunkEngineer = defineCard(acPrintedCard, {
  symbols: ["savior"],
  abilities: [
    {
      kind: "triggered",
      text: "Once per turn, when you diminish cards, you may lose one health to put one of those cards into your hand.",
      healthThreshold: 20,
      oncePerTurn: true,
      optional: true,
      trigger: { event: "diminished", firstInBatch: true },
      observer: { controller: "friendly" },
      cost: { kind: "health", amount: 1 },
      effects: [
        {
          type: "selectCards",
          target: { type: "selected", zones: ["oblivion"], recheckVersions: true },
          min: 1,
          max: 1,
          prompt: "Take a card diminished this way",
          then: [{ type: "returnToHand", target: { type: "selected", zones: ["oblivion"] } }],
        },
      ],
    },
    {
      kind: "activated",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 12 },
      },
      counter: "attack",
      countsAsTrap: true,
      text: "Counter - Attack. Engage to diminish up to three cards and gain defense. This counts as activating a Trap.",
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "chooseCount",
          controller: "friendly",
          max: 3,
          prompt: "Choose how many cards to diminish",
          then: [
            { type: "diminish", amount: { type: "chosenCount" }, controller: "friendly" },
            {
              type: "conditional",
              condition: { type: "diminishedHadDiscover" },
              then: [
                {
                  type: "modifyStats",
                  target: { type: "source" },
                  defense: { type: "movedCount" },
                  attack: 0,
                  duration: "endOfTurn",
                },
              ],
              otherwise: [
                {
                  type: "modifyStats",
                  target: { type: "source" },
                  defense: { type: "movedCount" },
                  attack: 0,
                  duration: "endOfClash",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
