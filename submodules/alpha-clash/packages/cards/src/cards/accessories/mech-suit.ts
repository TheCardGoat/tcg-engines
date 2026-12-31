//
// Mech Suit (ac-ac6-174) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/mech-suit.generated.ts";

export const MechSuit = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  attachRestriction: {
    text: "Only Iron Piston.",
    host: {
      type: "card",
      zones: ["contender"],
      cardTypes: ["contender"],
      characterName: "Iron Piston",
    },
  },
  conditionalAttachCost: {
    payForDiscount: { color: "black", pips: 2, cost: { kind: "diminish", amount: 3 } },
  },
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      preventDamage: {
        target: { type: "contender", controller: "friendly" },
        damageType: "any",
        diminishDamage: true,
      },
      text: 'Attached card gets +1/+1 and, "If your Contender would be dealt damage, instead prevent that damage and diminish X cards where X is the amount of damage being dealt".',
      statMod: {
        target: { type: "self" },
        attack: 1,
        defense: 1,
      },
    },
    {
      kind: "triggered",
      text: "Discover: Put this card into your hand.",
      trigger: { event: "diminished" },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "eventCard" },
          destination: "hand",
        },
      ],
    },
  ],
});
