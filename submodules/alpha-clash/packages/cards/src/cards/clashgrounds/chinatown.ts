//
// Chinatown (ac-ac3-057) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/chinatown.generated.ts";

export const Chinatown = defineCard(acPrintedCard, {
  abilities: [
    // The declared Weapon binds to targetId and the host to the first extra
    // target of the play (rule 113.6b).
    {
      kind: "triggered",
      text: "Trigger - Enter: You may attach a white Weapon in your Accessory Zone to a Clash card you control without paying that Weapon's attach cost.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [
        {
          type: "attach",
          weapon: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            colors: ["white"],
            zones: ["accessory"],
            chosen: true,
          },
          host: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "static",
      text: "[Cao Ling] Clash cards you control get +0/+1.",
      statMod: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          nameIncludes: "Cao Ling",
        },
        attack: 0,
        defense: 1,
      },
    },
  ],
});
