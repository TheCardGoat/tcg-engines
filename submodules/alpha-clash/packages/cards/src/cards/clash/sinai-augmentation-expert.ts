//
// Sinai, Augmentation Expert (ac-ac6-152) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sinai-augmentation-expert.generated.ts";

export const SinaiAugmentationExpert = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["savior"] }],
  abilities: [
    {
      kind: "triggered",
      condition: { type: "isObstructor" },
      trigger: { event: "obstructDeclared" },
      text: "On obstruction, attach a Weapon costing at most one to target friendly Clash card.",
      effects: [
        {
          type: "optionalAttach",
          required: true,
          weapon: {
            type: "card",
            zones: ["accessory", "clash"],
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            costAtMost: 1,
          },
          host: {
            type: "card",
            zones: ["clash"],
            cardTypes: ["clash"],
            controller: "friendly",
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "static",
      text: "Your Mecha Drailia Clash cards with a Nanoshield get +1/+1.",
      statMod: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          planets: ["Mecha Drailia"],
          attachedTokenWeaponName: "Nanoshield",
        },
        attack: 1,
        defense: 1,
      },
    },
  ],
});
