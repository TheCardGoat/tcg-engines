//
// Kilimanjaro, Magma Guardian (ac-ac4-011) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kilimanjaro-magma-guardian.generated.ts";

export const KilimanjaroMagmaGuardian = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Discard one card, then draw one card.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "chooseTarget",
          prompt: "Choose a card to discard",
          target: { type: "card", controller: "friendly", zones: ["hand"] },
          effects: [{ type: "discardTarget" }],
        },
        { type: "draw", controller: "friendly", amount: 1 },
      ],
    },
    {
      kind: "triggered",
      text: "At the start of your turn, you may banish a card from your Oblivion. If you do, target Contender loses one health. If that card had an initial resource cost of four or more, that Contender loses two health instead.",
      trigger: { event: "startOfTurn" },
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", controller: "friendly", zones: ["oblivion"] },
          prompt: "Choose a card to banish from your Oblivion",
          effects: [
            {
              type: "banish",
              target: { type: "card", controller: "friendly", zones: ["oblivion"], chosen: true },
              bind: "banished",
            },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "chooseTarget",
                  target: { type: "contender", controller: "any" },
                  prompt: "Choose a Contender to lose health",
                  effects: [
                    {
                      type: "conditional",
                      condition: {
                        type: "boundProperty",
                        binding: "banished",
                        property: "resourceCostTotal",
                        comparison: { operator: "gte", value: 4 },
                      },
                      then: [
                        {
                          type: "loseHealth",
                          controller: "any",
                          target: { type: "contender", controller: "any", chosen: true },
                          amount: 2,
                        },
                      ],
                      otherwise: [
                        {
                          type: "loseHealth",
                          controller: "any",
                          target: { type: "contender", controller: "any", chosen: true },
                          amount: 1,
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "If you control a [Kilimanjaro] Contender, cards in your Banished Zone count towards Magnitude.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["contender"],
          cardTypes: ["contender"],
          nameIncludes: "Kilimanjaro",
        },
        comparison: { operator: "gte", value: 1 },
      },
      additionalMagnitudeZones: ["banished"],
    },
  ],
});
