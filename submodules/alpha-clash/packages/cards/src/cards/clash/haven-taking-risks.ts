//
// Haven, Taking Risks (ac-ac2-085) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-taking-risks.generated.ts";

export const HavenTakingRisks = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Reveal the top card of your deck. You may have your Contender lose health equal to that card's initial resource cost. If you do, put two Collection Counters on target Relic you control, then put the revealed card into your hand.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "revealTop",
          controller: "friendly",
          count: 1,
          bind: "revealed",
          remainder: "topOfDeck",
        },
        {
          type: "conditional",
          condition: {
            type: "boundCardType",
            binding: "revealed",
            cardTypes: ["contender", "clash", "accessory", "clashground", "action"],
          },
          then: [
            {
              type: "chooseTarget",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["accessory"],
                zones: ["accessory"],
                subtypes: ["relic"],
              },
              effects: [
                {
                  type: "optional",
                  prompt: "Pay health equal to the revealed card's initial resource cost?",
                  cost: {
                    kind: "health",
                    amount: {
                      type: "boundProperty",
                      binding: "revealed",
                      property: "resourceCostTotal",
                    },
                  },
                  effects: [
                    {
                      type: "addCounters",
                      target: {
                        type: "card",
                        controller: "friendly",
                        cardTypes: ["accessory"],
                        zones: ["accessory"],
                        subtypes: ["relic"],
                        chosen: true,
                      },
                      counter: "collection",
                      amount: 2,
                    },
                    { type: "returnToHand", target: { type: "bound", binding: "revealed" } },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
