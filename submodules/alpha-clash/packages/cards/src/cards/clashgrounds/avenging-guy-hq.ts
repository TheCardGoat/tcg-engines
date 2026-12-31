//
// Avenging Guy HQ (ac-ac5-035) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/avenging-guy-hq.generated.ts";

export const AvengingGuyHq = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Put a Contender Weapon from the top of your deck into your hand, then diminish the remainder.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["contender-weapon"],
            zones: ["deck"],
          },
          destination: "hand",
          amount: 1,
        },
        {
          type: "diminish",
          controller: "friendly",
          amount: 2,
        },
      ],
    },
    {
      kind: "static",
      text: "[Rogue symbol] Clash cards get +0/+1.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          affiliations: ["rogue"],
        },
        attack: 0,
        defense: 1,
      },
    },
  ],
});
