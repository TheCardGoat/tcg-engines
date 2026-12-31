//
// Moxie, Fully Loaded (ac-ac1-011) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/moxie-fully-loaded.generated.ts";

export const MoxieFullyLoaded = defineCard(acPrintedCard, {
  keywords: ["flight"],
  selfCostReduction: {
    optional: true,
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        zones: ["accessory"],
        unattached: true,
      },
      comparison: { operator: "gte", value: 2 },
    },
    pips: { black: 1 },
  },
  abilities: [
    // Only Trap activations use this black-pip reduction.
    {
      kind: "static",
      text: "The resource cost to activate Traps you control is reduced by B.",
      playCostReduction: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["accessory"],
          subtypes: ["trap"],
        },
        amount: 1,
        color: "black",
      },
    },
    {
      kind: "triggered",
      text: "Trigger - Enter: You may attach one Weapon you control to this card without paying that Weapon's attach cost.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            excludeSubtypes: ["contender-weapon"],
            zones: ["accessory"],
            unattached: true,
          },
          prompt: "Choose a Weapon to attach to Moxie",
          effects: [
            {
              type: "attach",
              weapon: {
                type: "card",
                controller: "friendly",
                cardTypes: ["accessory"],
                subtypes: ["weapon"],
                excludeSubtypes: ["contender-weapon"],
                zones: ["accessory"],
                unattached: true,
                chosen: true,
              },
            },
          ],
        },
      ],
    },
  ],
});
