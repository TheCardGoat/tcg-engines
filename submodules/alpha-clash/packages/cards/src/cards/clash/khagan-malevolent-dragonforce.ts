import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/khagan-malevolent-dragonforce.generated.ts";
export const KhaganMalevolentDragonforce = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: Look at the top five cards of your deck. You may reveal a Contender Weapon and put it into your hand. Put the rest on the bottom in any order.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "lookTopPick",
          amount: 5,
          optionalPick: true,
          revealPick: true,
          remainderDestination: "bottom",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["deck"],
            cardTypes: ["accessory"],
            subtypes: ["contender-weapon"],
          },
        },
      ],
    },
    {
      kind: "triggered",
      text: "When this deals clash damage to a Contender, you may discard a Contender Weapon. If you do, return target Contender Weapon from your Oblivion to your hand.",
      trigger: { event: "dealtClashDamageToContender" },
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["oblivion"],
            cardTypes: ["accessory"],
            subtypes: ["contender-weapon"],
          },
          prompt: "Choose a Contender Weapon to return before discarding",
          effects: [
            {
              type: "discard",
              controller: "friendly",
              amount: 1,
              cardTypes: ["accessory"],
              subtypes: ["contender-weapon"],
            },
            {
              type: "conditional",
              condition: { type: "discardedCountAtLeast", value: 1 },
              then: [
                {
                  type: "returnToHand",
                  target: {
                    type: "card",
                    controller: "friendly",
                    zones: ["oblivion"],
                    cardTypes: ["accessory"],
                    subtypes: ["contender-weapon"],
                    chosen: true,
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
