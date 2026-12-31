//
// Sinai, Systems Online (ac-ac7-158) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sinai-systems-online.generated.ts";

export const SinaiSystemsOnline = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "With a Mecha Drailia Contender, this can attach more than one Weapon.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["contender"],
          planets: ["Mecha Drailia"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      unlimitedWeaponAttachments: true,
    },
    {
      kind: "triggered",
      text: "On attack, attach target friendly Weapon costing two or less to this without paying.",
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "attach",
          weapon: {
            type: "card",
            zones: ["accessory", "clash"],
            cardTypes: ["accessory"],
            controller: "friendly",
            subtypes: ["weapon"],
            costAtMost: 2,
            chosen: true,
          },
          host: { type: "source" },
        },
      ],
    },
    {
      kind: "static",
      text: "Cannot be obstructed with an attached Nanoshield.",
      condition: { type: "hasAttachedWeapon", nameIncludes: "Nanoshield" },
      obstructionGuard: { target: { type: "source" } },
    },
  ],
});
